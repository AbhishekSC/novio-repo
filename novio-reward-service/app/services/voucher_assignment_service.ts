/* eslint-disable @typescript-eslint/no-explicit-any */
import { DateTime } from 'luxon';
import logger from '@adonisjs/core/services/logger';
import VoucherMaster from '#models/voucher_master';
import VoucherMasterV2 from '#models/voucher_master_v2';
import CustomerReward from '#models/customer_reward';
import RewardsTransaction from '#models/rewards_transaction';
import UnProcessableException from '#exceptions/un_processable_exception';
import RewardsAssignmentQueueLog from '#models/rewards_assignment_queue_log';
import RewardsTransactionBreakup from '#models/rewards_transaction_breakup';
import { RewardsAssignmentStatusEnum, RewardsStatusEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';
import { RewardsSummaryTypeEnum, RewardsTransactionStatusEnum } from '#contracts/enums/rewards';
import { QwikCilverResponseStatusEnum } from '#contracts/enums/vouchers';
import EdenredService, { EdenredStatusEnum, type EdenredVoucherAssignmentRequestType } from '#libraries/edenred/index';
import QwikCilverService, { type CustomerVoucherRequestType } from '#libraries/qwikcilver/index';
import { type CreateOrderRequestDataType } from '#libraries/qwikcilver/create_order';
import { type QwikCilverCardDetailsType } from '#libraries/qwikcilver/activated_cards';
import HubbleService from '#libraries/hubble/index';
import {
  type CreateOrderRequestDataType as HubbleCreateOrderRequestDataType,
  type HubbleVoucherType,
} from '#libraries/hubble/create_order';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import NovioApiClient from '#services/novio_api_client';
import CommonHelper from '#helpers/common';
import db from '@adonisjs/lucid/services/db';

const MAX_REWARDS_ASSIGNMENT_RETRY_COUNT = 5;

// The voucher snapshot saved into RewardsTransaction.meta.voucher at
// purchase time by voucher_purchase_service.ts's initiate() — already
// normalized there from either VoucherMaster (V1) or VoucherMasterV2,
// whichever the purchase actually resolved against. This is the ONLY
// correct source for "which voucher did this customer buy" at assignment
// time: a live VoucherMaster.find(voucherId) here would only ever check the
// V1 table, silently failing or resolving the wrong row for any V2
// purchase. Faithful port of the original RewardsAssignmentQueue.process(),
// which read this same way (`rewardTransaction.meta?.voucher`), never via a
// live catalog lookup.
type VoucherSnapshotType = {
  id: string;
  brandName?: string;
  title?: string;
  denomination: number;
  amount: number;
  savings?: number;
  coins: number;
  partner: VoucherPartnerEnum;
  productCode: string;
  uatProductCode: string;
  monthlyDenominationRedemptionLimit?: number;
  logo?: string;
  voucherBanner?: string;
  voucherCardBanner?: string;
};

export type VoucherAssignmentTriggerPayloadType = {
  customerId: number;
  voucherId: string;
  transactionId: number;
  voucherPartner: VoucherPartnerEnum;
  // Only needed the first time a CustomerReward row is created for this
  // transaction — a retry reads it back off that existing row instead.
  rewardTransactionId: number | null;
  // customer-api already has Customer/Mobile on hand when it publishes the
  // trigger event, so it's included directly here instead of reward-service
  // making a live HTTP call back for it on every single process() run
  // (including every retry) — removes a network round-trip from the
  // consumer's hot path entirely. Persisted onto RewardsAssignmentQueueLog
  // at creation time so later retries read it back from that row, never
  // needing it re-supplied.
  customerName: string | null;
  mobileNumber: string | null;
};

type CustomerProfileType = { fullName: string; mobile: string | null };

type RedemptionDetailsType = Record<string, string>;

// Faithful port of customer-api's RewardsAssignmentQueue.process() — the
// assignment worker now runs entirely in-process here (Edenred/QwikCilver/
// Hubble calls included), operating on this service's own local
// CustomerReward/RewardsAssignmentQueueLog/VoucherMaster tables. The
// FOR UPDATE SKIP LOCKED row-lock guard is retained from customer-api:
// this protects against concurrent partition consumers, Kafka duplicate re-deliveries,
// and simultaneous CLI retries racing for the exact same queue log row.
//
// Not ported: RewardsService.getRewardInvoice()'s invoice pre-generation
// side effect (the real code generates then immediately deletes the PDF as
// a caching side effect) — invoice/Document generation is customer-api's
// own domain and needs its own design once CustomerReward's cross-service
// read path for that is worked out. Flagged, not silently dropped.
class VoucherAssignmentService {
  public async processAssignmentTrigger(payload: VoucherAssignmentTriggerPayloadType): Promise<boolean> {
    const rewardsAssignmentQueue = await RewardsAssignmentQueueLog.create({
      customerId: payload.customerId,
      voucherId: payload.voucherId,
      transactionId: payload.transactionId,
      voucherPartner: payload.voucherPartner,
      customerName: payload.customerName,
      mobileNumber: payload.mobileNumber,
      retryCount: 0,
      assignmentStatus: RewardsAssignmentStatusEnum.IN_PROGRESS,
    });

    return this.process(rewardsAssignmentQueue.id, payload);
  }

  // Faithful port of the "find existing log for this transaction, retry it;
  // else create a fresh one" branch from customer-api's
  // RewardsTransactionReprocessQueue.voucherReAssignment().
  public async retryOrCreateAssignment(payload: VoucherAssignmentTriggerPayloadType): Promise<boolean> {
    const existing = await RewardsAssignmentQueueLog.query().where({ transactionId: payload.transactionId }).first();
    if (existing) {
      // Prefer the profile already stored on the existing row — it reflects
      // what was on hand the first time this transaction was ever triggered,
      // and the caller here may not have fresh profile data to offer anyway.
      return this.process(existing.id, {
        ...payload,
        customerName: existing.customerName ?? payload.customerName,
        mobileNumber: existing.mobileNumber ?? payload.mobileNumber,
      });
    }
    return this.processAssignmentTrigger(payload);
  }

  // Faithful port of commands/RewardsAssignmentRetry.ts's per-row retry call
  // — re-runs process() on an existing log row and bumps its retryCount.
  public async retryAssignment(rewardsAssignmentQueueLogId: number): Promise<boolean> {
    const log = await RewardsAssignmentQueueLog.find(rewardsAssignmentQueueLogId);
    if (!log) {
      return false;
    }
    const result = await this.process(rewardsAssignmentQueueLogId, {
      customerId: log.customerId,
      voucherId: log.voucherId,
      transactionId: log.transactionId,
      voucherPartner: log.voucherPartner,
      rewardTransactionId: null,
      customerName: log.customerName,
      mobileNumber: log.mobileNumber,
    });
    return result;
  }

  public async getAssignmentStatus(
    customerId: number,
    transactionId: number,
  ): Promise<{ exists: boolean; status: RewardsStatusEnum | null }> {
    const reward = await CustomerReward.query().where({ customerId, transactionId, isDeleted: false }).first();
    return { exists: !!reward, status: reward?.status ?? null };
  }

  // Self-sufficient status check: answers purely from reward-service's own
  // already-tracked state (RewardsTransaction.status for the hold/payment
  // lifecycle, CustomerReward.status for assignment) — no live
  // PaymentGateway poll, no novio-api call. Looked up by orderId, the one
  // identifier reward-service has from the moment the hold is created (see
  // voucher_purchase_service.initiate()'s orderId backfill).
  public async getTransactionStatusByOrderId(
    customerId: number,
    orderId: string,
  ): Promise<{
    transactionId: number;
    orderId: string;
    voucherId: string | null;
    title: string | null;
    logo: string | null;
    amount: number | null;
    coins: number;
    paymentStatus: string;
    assignmentStatus: RewardsStatusEnum | null;
  }> {
    const rewardsTransaction = await RewardsTransaction.query()
      .where({ customerId, orderId, isDeleted: false })
      .first();
    if (!rewardsTransaction) {
      throw new UnProcessableException('No transaction found for this orderId');
    }

    const customerReward = await CustomerReward.query()
      .where({ customerId, rewardTransactionId: rewardsTransaction.id, isDeleted: false })
      .first();

    // Priority: CustomerReward (post-assignment, authoritative) -> the
    // resolved-at-purchase-time snapshot in RewardsTransaction.meta (correct
    // for the pre-assignment window, since it's what was actually charged,
    // not a re-resolved price that could drift) -> live catalog lookup as a
    // last resort (only hit for pre-fix holds that never got meta.voucher set).
    const metaVoucher = rewardsTransaction.meta?.voucher as
      | { title?: string; logo?: string; amount?: number }
      | undefined;

    let title: string | null = null;
    let logo: string | null = null;
    let amount: number | null = null;
    if (customerReward?.voucherDetails) {
      title = (customerReward.voucherDetails as { header?: string }).header ?? null;
      logo = (customerReward.voucherDetails as { logo?: string }).logo ?? null;
      amount = customerReward.amount;
    } else if (metaVoucher) {
      title = metaVoucher.title ?? null;
      logo = metaVoucher.logo ?? null;
      amount = metaVoucher.amount ?? null;
    } else if (rewardsTransaction.voucherId) {
      const voucher = await VoucherMasterV2.find(rewardsTransaction.voucherId);
      title = voucher?.header ?? null;
      logo = voucher?.logo ?? null;
    }

    return {
      transactionId: rewardsTransaction.id,
      orderId,
      voucherId: rewardsTransaction.voucherId,
      title,
      logo,
      amount,
      coins: rewardsTransaction.coins,
      paymentStatus: rewardsTransaction.status,
      assignmentStatus: customerReward?.status ?? null,
    };
  }

  // Customer-initiated refund — fully owned decision (is this refund even
  // allowed, release the held/spent coins, mark the assignment record) with
  // exactly one bridge call out, for the one thing reward-service never
  // owns: the real Airpay/PayU refund transaction. Uses orderId, not the
  // numeric PaymentTransaction id, because that numeric id only becomes
  // known to reward-service once a CustomerReward row exists — a refund
  // requested before assignment even starts would have no such row yet.
  public async initiateRefundByOrderId(
    customerId: number,
    orderId: string,
    refundReason?: string,
  ): Promise<{ refundStatus: string }> {
    const rewardsTransaction = await RewardsTransaction.query()
      .where({ customerId, orderId, isDeleted: false })
      .first();
    if (!rewardsTransaction) {
      throw new UnProcessableException('No transaction found for this orderId');
    }

    const customerReward = await CustomerReward.query()
      .where({ customerId, rewardTransactionId: rewardsTransaction.id, isDeleted: false })
      .first();

    if (customerReward?.status === RewardsStatusEnum.ASSIGNED) {
      throw new UnProcessableException('Refund is not allowed for assigned rewards');
    }

    // Same guard as the assignment worker's own refundRewardsAssignment
    // (see its comment) — the underlying burn already moved hold->spent, so
    // this purchase is done from the coin side regardless of what the
    // customer is asking for now; refuse before any cash moves.
    if (rewardsTransaction.status === RewardsTransactionStatusEnum.COMPLETED) {
      throw new UnProcessableException('Refund is not allowed for a completed reward transaction');
    }

    const refund = await NovioApiClient.initiateVoucherRefund({
      customerId,
      orderId,
      refundReason,
    });

    // Not swallowed silently anymore — the cash side has already moved at
    // this point, so a failure here means the reward side is now out of
    // sync with it; that must be visible, not disappear into a bare
    // .catch(() => undefined).
    try {
      await RewardsBurnTransactionService.markRefundInitiated(rewardsTransaction.id);
    } catch (error) {
      logger.error(
        { err: error, rewardTransactionId: rewardsTransaction.id, customerId, orderId },
        'markRefundInitiated failed after the cash refund already succeeded — reward side is now out of sync with payment',
      );
    }
    if (customerReward) {
      await this.markRefundInitiatedStatus(customerId, customerReward.transactionId);
    }

    return { refundStatus: refund.refundStatus };
  }

  // Faithful port of customer-api's VoucherMasterService.getPurchasedVoucherDetails()
  // — the customer's "my voucher" screen (voucher code/PIN, coin breakdown,
  // latest banner/logo). Moved here in full (not just the CustomerReward
  // lookup) since none of this logic ever depended on anything only
  // customer-api owns — see PURCHASED_DETAILS_APP_VERSION_THRESHOLD below,
  // ported from customer-api's own VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION.
  public async getPurchasedDetails(
    customerId: number,
    transactionId: number,
    appVersion?: string,
  ): Promise<{
    voucherDetails: Record<string, unknown> | null;
    promotionalCoins: number;
    coins: number;
    redemptionDetails: Record<string, unknown> | undefined;
    rewardId: number;
  } | null> {
    const customerReward = await CustomerReward.query()
      .where({ customerId, transactionId, isDeleted: false, status: RewardsStatusEnum.ASSIGNED })
      .first();

    if (!customerReward) {
      return null;
    }

    let redemptionDetails: Record<string, unknown> | undefined;
    const partner = (customerReward.voucherDetails as { partner?: string } | null)?.partner;
    const details = customerReward.redemptionDetails as Record<string, string> | null;

    if (partner === VoucherPartnerEnum.EDENRED) {
      redemptionDetails = { edenredDetails: details };
    } else if (partner === VoucherPartnerEnum.QWIKCILVER) {
      const labels = (details as unknown as { labels?: Record<string, string> })?.labels ?? {};
      const rows = Object.entries(labels).map(([key, label]) => ({ label, value: details?.[key] }));
      redemptionDetails = { qwikCilverDetails: rows };
    } else if (partner === VoucherPartnerEnum.HUBBLE) {
      const rows: { label: string; value: string }[] = [];
      if (details?.voucherCode) {
        rows.push({ label: 'Voucher Code', value: details.voucherCode });
      }
      if (details?.pinCode) {
        rows.push({ label: 'PIN Code', value: details.pinCode });
      }
      if (details?.validity) {
        rows.push({ label: 'Valid Till', value: details.validity });
      }
      redemptionDetails = { qwikCilverDetails: rows };
    }

    const [{ promoCoins, coins }, latestVoucher] = await Promise.all([
      this.getRewardTransactionBreakupDetails(customerReward.rewardTransactionId),
      this.getLatestVoucherAssets((customerReward.voucherDetails as { id?: string } | null)?.id),
    ]);

    const formattedVoucherDetails = this.formatVoucherForAppVersion(
      customerReward.voucherDetails as Record<string, unknown> | null,
      appVersion,
    );

    if (formattedVoucherDetails) {
      if (latestVoucher?.logo) {
        formattedVoucherDetails.logo = latestVoucher.logo;
      }
      if (latestVoucher?.voucherBanner) {
        formattedVoucherDetails.voucherBanner = latestVoucher.voucherBanner;
      }
      if (latestVoucher?.voucherCardBanner) {
        formattedVoucherDetails.voucherCardBanner = latestVoucher.voucherCardBanner;
      }
    }

    return {
      voucherDetails: formattedVoucherDetails,
      promotionalCoins: promoCoins,
      coins: coins || customerReward.coins,
      redemptionDetails,
      rewardId: Number(customerReward.id),
    };
  }

  private async getRewardTransactionBreakupDetails(
    rewardTransactionId: number,
  ): Promise<{ promoCoins: number; coins: number }> {
    const breakups = await RewardsTransactionBreakup.query()
      .where({ rewardsTransactionId: rewardTransactionId, isDeleted: false })
      .preload('rewardsSummary');

    let promoCoins = 0;
    let coins = 0;
    for (const breakup of breakups) {
      if (breakup.rewardsSummary?.type === RewardsSummaryTypeEnum.PROMOTIONAL) {
        promoCoins += breakup.coins;
      } else {
        coins += breakup.coins;
      }
    }

    return { promoCoins, coins };
  }

  private async getLatestVoucherAssets(voucherId?: string): Promise<{
    id: string;
    logo: string | null;
    voucherBanner: string | null;
    voucherCardBanner: string | null;
  } | null> {
    if (!voucherId) {
      return null;
    }

    const v1Voucher = await VoucherMaster.query()
      .select('id', 'logo', 'voucherBanner', 'voucherCardBanner')
      .where('id', voucherId)
      .first();

    if (v1Voucher) {
      return v1Voucher.serialize() as {
        id: string;
        logo: string | null;
        voucherBanner: string | null;
        voucherCardBanner: string | null;
      };
    }

    const v2Voucher = await VoucherMasterV2.query()
      .select('id', 'logo', 'voucherBanner', 'voucherCardBanner')
      .where('id', voucherId)
      .first();

    return v2Voucher
      ? (v2Voucher.serialize() as {
          id: string;
          logo: string | null;
          voucherBanner: string | null;
          voucherCardBanner: string | null;
        })
      : null;
  }

  // Faithful port of customer-api's Utils.isAppVersionGreaterOrEqualToBaseVersion,
  // used only for this one threshold check (matches VoucherPricingService's
  // own private copy of the same comparison logic, kept separate to avoid
  // coupling this unrelated formatting rule to pricing-tier resolution).
  private isAppVersionAtLeast(appVersion: string | undefined, baseVersion: string): boolean {
    if (!appVersion) {
      return false;
    }
    const [v1, v2, v3] = appVersion.split('.').map(Number);
    const [b1, b2, b3] = baseVersion.split('.').map(Number);
    if (v1 !== b1) {
      return v1 > b1;
    }
    if (v2 !== b2) {
      return v2 > b2;
    }
    return v3 >= b3;
  }

  // Faithful port of customer-api's VoucherMasterService.VOUCHER_SAVINGS_DOUBLE_PRECISION_VERSION.
  private static readonly PURCHASED_DETAILS_APP_VERSION_THRESHOLD = '1.9.1';

  private formatVoucherForAppVersion(
    voucherData: Record<string, unknown> | null,
    appVersion?: string,
  ): Record<string, unknown> | null {
    if (!voucherData) {
      return null;
    }
    const shouldTypecastToInteger = !this.isAppVersionAtLeast(
      appVersion,
      VoucherAssignmentService.PURCHASED_DETAILS_APP_VERSION_THRESHOLD,
    );

    if (!shouldTypecastToInteger) {
      return voucherData;
    }

    const formatted = { ...voucherData };
    if (typeof formatted.savings === 'number') {
      formatted.savings = Math.floor(formatted.savings);
    }
    if (typeof formatted.costToCredilio === 'number') {
      formatted.costToCredilio = Math.floor(formatted.costToCredilio);
    }
    return formatted;
  }

  public async markRefundInitiatedStatus(customerId: number, transactionId: number): Promise<void> {
    const reward = await CustomerReward.query().where({ customerId, transactionId }).first();
    if (reward) {
      reward.merge({ status: RewardsStatusEnum.REFUND_INITIATED });
      await reward.save();
    }
  }

  // Closes the gap flagged in processAssignmentTrigger's own doc comment —
  // customer-api's RewardsService.generateRewardInvoice() used to read this
  // row locally; the real row now lives here. Returns only the fields that
  // invoice generation actually needs — Payment (orderId's ultimate source,
  // PaymentTransaction) stays customer-api's own domain, excluded here.
  public async getForInvoice(customerRewardId: number): Promise<{
    customerId: number;
    amount: number;
    createdAt: string;
    invoiceNumber: number | null;
    orderId: string | null;
    transactionId: number;
    voucherHeader: string | null;
    documentId: number | null;
  } | null> {
    const reward = await CustomerReward.find(customerRewardId);
    if (!reward) {
      return null;
    }
    return {
      customerId: reward.customerId,
      amount: reward.amount,
      createdAt: reward.createdAt.toISO() as string,
      invoiceNumber: reward.invoiceNumber,
      orderId: reward.orderId,
      transactionId: reward.transactionId,
      voucherHeader: (reward.voucherDetails as { header?: string } | null)?.header ?? null,
      documentId: reward.documentId,
    };
  }

  // Lets customer-api's LOCAL invoice-number assignment path (for
  // pre-migration legacy rewards) stay collision-free against numbers
  // already assigned here — symmetric with assignInvoiceNumber's own
  // minimumNumber parameter below, which does the same check in reverse.
  public async getMaxInvoiceNumber(): Promise<number> {
    const lastReward = await CustomerReward.query()
      .whereNotNull('invoiceNumber')
      .orderBy('invoiceNumber', 'desc')
      .first();
    return lastReward?.invoiceNumber ?? 0;
  }

  // Invoice numbers must stay globally sequential across the
  // local-legacy/reward-service boundary (GST compliance — no gaps, no
  // duplicates), so customer-api passes its own local max+1 as
  // minimumNumber. Row-locked so two concurrent requests for the same
  // reward (or racing requests for different rewards) can never be
  // assigned the same number.
  public async assignInvoiceNumber(customerRewardId: number, minimumNumber: number): Promise<number> {
    return db.transaction(async (trx) => {
      const reward = await CustomerReward.query({ client: trx })
        .where('id', customerRewardId)
        .forUpdate()
        .firstOrFail();

      if (reward.invoiceNumber) {
        return reward.invoiceNumber;
      }

      const lastReward = await CustomerReward.query({ client: trx })
        .whereNotNull('invoiceNumber')
        .orderBy('invoiceNumber', 'desc')
        .forUpdate()
        .first();

      const nextNumber = Math.max(minimumNumber, (lastReward?.invoiceNumber ?? 0) + 1);

      reward.invoiceNumber = nextNumber;
      reward.useTransaction(trx);
      await reward.save();

      return nextNumber;
    });
  }

  // Caches the generated invoice PDF's S3 Document reference, same as the
  // local CustomerReward.documentId write-back used to — so a repeat
  // request serves the cached PDF instead of regenerating it.
  public async setInvoiceDocumentId(customerRewardId: number, documentId: number): Promise<void> {
    const reward = await CustomerReward.find(customerRewardId);
    if (reward) {
      reward.documentId = documentId;
      await reward.save();
    }
  }

  // No longer called — profile now arrives on the trigger payload itself
  // (see VoucherAssignmentTriggerPayloadType). Kept for reference only.
  // private async getCustomerProfile(customerId: number): Promise<CustomerProfileType> {
  //   return NovioApiClient.getCustomerProfile(customerId)
  // }

  private async storeError(rewardsAssignmentQueueLogId: number, errorDetails: string): Promise<void> {
    const log = await RewardsAssignmentQueueLog.find(rewardsAssignmentQueueLogId);
    if (!log) {
      return;
    }
    log.merge({
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
      assignmentStatus: RewardsAssignmentStatusEnum.FAILED,
    });
    await log.save();
  }

  // Safety net only, for rows created before this snapshot fix existed (no
  // full voucher snapshot in meta) — a live V1 lookup is still wrong for a
  // V2 purchase, but it's strictly no worse than what every assignment used
  // to do, and keeps already-in-flight legacy rows from permanently failing.
  private async legacyVoucherFallback(voucherId: string): Promise<VoucherSnapshotType | null> {
    const v1Voucher = await VoucherMaster.find(voucherId);
    return v1Voucher
      ? {
          id: v1Voucher.id,
          brandName: v1Voucher.brandName,
          denomination: v1Voucher.denomination,
          amount: v1Voucher.amount,
          coins: v1Voucher.coins,
          partner: v1Voucher.partner,
          productCode: v1Voucher.productCode,
          uatProductCode: v1Voucher.uatProductCode ?? '',
        }
      : null;
  }

  private getVoucherProductCode(voucherMaster: VoucherSnapshotType): string {
    return CommonHelper.isProduction() ? voucherMaster.productCode : (voucherMaster.uatProductCode ?? '');
  }

  public async process(
    rewardsAssignmentQueueLogId: number,
    payload: VoucherAssignmentTriggerPayloadType,
  ): Promise<boolean> {
    let customerRewardsId: number | undefined;
    let resolvedRewardTransactionId: number | null = null;

    const rewardsAssignmentQueue = await RewardsAssignmentQueueLog.query()
      .where('id', rewardsAssignmentQueueLogId)
      .where('processed', false)
      .forUpdate()
      .skipLocked()
      .first();

    if (!rewardsAssignmentQueue) {
      // Two different reasons this lookup can come back empty, and they need
      // opposite outcomes: a concurrent worker holding the row's lock (true
      // SKIP LOCKED case) means genuinely not-done-yet — don't commit, let
      // redelivery retry once the lock releases. But a row that's already
      // processed=true (this message was already handled by an earlier
      // delivery) is NOT locked by anyone — it's just excluded by the
      // `where('processed', false)` filter. Returning false unconditionally
      // here used to treat both cases the same, which meant a redelivery of
      // an ALREADY-SUCCESSFULLY-COMPLETED message would also never commit
      // and loop forever — the exact same partition-blocking symptom as the
      // permanent-failure case below, just for a benign reason instead.
      const alreadyProcessed = await RewardsAssignmentQueueLog.query()
        .where('id', rewardsAssignmentQueueLogId)
        .where('processed', true)
        .first();
      return Boolean(alreadyProcessed);
    }

    try {
      const redemptionDetails: RedemptionDetailsType = {};
      const meta: Record<string, unknown> = {};
      const { customerId, transactionId, voucherId } = rewardsAssignmentQueue;
      let status: RewardsStatusEnum = RewardsStatusEnum.ASSIGNMENT_IN_PROGRESS;

      const customerRequestPayload: CustomerVoucherRequestType = {
        voucherId,
        customerId,
        transactionId,
      };

      // Sourced from the trigger payload (customer-api already has this on
      // hand when it publishes the event) instead of a live HTTP call back —
      // removes a network round-trip from every single process() run,
      // including every retry, since it's persisted onto the log row too.
      const customerProfile: CustomerProfileType = {
        fullName: payload.customerName || 'Customer',
        mobile: payload.mobileNumber,
      };

      const [customerRewardCount, existingCustomerRewardForTxn] = await Promise.all([
        CustomerReward.query()
          .where({
            transactionId: rewardsAssignmentQueue.transactionId,
            customerId: rewardsAssignmentQueue.customerId,
            status: RewardsStatusEnum.ASSIGNED,
            isDeleted: false,
          })
          .count('* as total')
          .pojo<{ total: string | number }>()
          .first(),
        CustomerReward.query()
          .where({
            transactionId: rewardsAssignmentQueue.transactionId,
            customerId: rewardsAssignmentQueue.customerId,
          })
          .first(),
      ]);

      // A first-time creation needs rewardTransactionId from the trigger
      // payload (only customer-api's PaymentTransaction knows it at that
      // point); a retry reads it back off the CustomerReward row this
      // service already created on the first attempt.
      const rewardTransactionId = existingCustomerRewardForTxn?.rewardTransactionId ?? payload.rewardTransactionId;
      if (!rewardTransactionId) {
        throw new Error('Reward Transaction not found');
      }
      resolvedRewardTransactionId = rewardTransactionId;

      // The voucher the customer actually bought — read from the snapshot
      // saved at purchase time (voucher_purchase_service.ts's initiate()),
      // not from a live catalog lookup. A live VoucherMaster.find() only
      // ever checks the V1 table, so it would silently fail or resolve the
      // wrong row for any purchase made against VoucherMasterV2. Falls back
      // to a live V1 lookup only for pre-fix legacy rows that never got a
      // full voucher snapshot persisted.
      const rewardsTransaction = await RewardsTransaction.find(rewardTransactionId);
      const voucherSnapshot = rewardsTransaction?.meta?.voucher as VoucherSnapshotType | undefined;
      const voucher: VoucherSnapshotType | null =
        voucherSnapshot && 'partner' in voucherSnapshot
          ? voucherSnapshot
          : await this.legacyVoucherFallback(rewardsAssignmentQueue.voucherId);

      if (!voucher) {
        throw new Error('Voucher not found');
      }

      // Faithful port of the original RewardsAssignmentQueue.process()'s own
      // COMPLETED guard, dropped during migration — if the underlying burn
      // already moved hold->spent (coins fully consumed) by the time this
      // runs, the purchase is done from the coin side regardless of what
      // happens next; refunding cash on top of that (e.g. via the retry-
      // exhaustion or vendor-failure paths below, both of which call
      // refundRewardsAssignment) would refund money for a purchase whose
      // reward side already says complete. No refund attempted here at all.
      if (rewardsTransaction?.status === RewardsTransactionStatusEnum.COMPLETED) {
        rewardsAssignmentQueue.merge({
          processed: true,
          processedAt: DateTime.local(),
          remark: `Reward Transaction already completed for Transaction ID ${rewardsAssignmentQueue.transactionId}`,
          error: false,
        });
        await rewardsAssignmentQueue.save();
        return true;
      }

      if (Number(customerRewardCount?.total ?? 0) > 0) {
        rewardsAssignmentQueue.merge({
          processed: true,
          processedAt: DateTime.local(),
          remark: `Customer have already been assigned reward for Airpay Transaction ID ${rewardsAssignmentQueue.transactionId}`,
          error: false,
        });
        await rewardsAssignmentQueue.save();
        return true;
      }

      if (rewardsAssignmentQueue.retryCount >= MAX_REWARDS_ASSIGNMENT_RETRY_COUNT) {
        await this.refundRewardsAssignment(rewardsAssignmentQueue, rewardTransactionId);
        return true;
      }

      let customerReward = existingCustomerRewardForTxn;

      if (customerReward && customerReward.status === RewardsStatusEnum.ASSIGNED) {
        rewardsAssignmentQueue.merge({
          processed: true,
          processedAt: DateTime.local(),
          remark: `Customer have already been assigned reward for Airpay Transaction ID ${rewardsAssignmentQueue.transactionId}`,
          error: false,
        });
        await rewardsAssignmentQueue.save();
        return true;
      }

      const orderId = customerReward ? customerReward.orderId : `novio_${CommonHelper.uniqueString()}`;

      if (!customerReward) {
        customerReward = await CustomerReward.create({
          customerId: rewardsAssignmentQueue.customerId,
          voucherId: rewardsAssignmentQueue.voucherId,
          transactionId: rewardsAssignmentQueue.transactionId,
          rewardTransactionId,
          transactionStatus: 'SUCCESS',
          status: RewardsStatusEnum.ASSIGNMENT_IN_PROGRESS,
          amount: voucher.amount,
          coins: voucher.coins,
          orderId: orderId ?? '',
          voucherDetails: voucher as Partial<VoucherMaster>,
          isDeleted: false,
        });
      }
      customerRewardsId = customerReward.id;

      if (voucher.partner === VoucherPartnerEnum.EDENRED) {
        const edenredRequestData = {
          products: this.getVoucherProductCode(voucher),
          manualQuantity: 1,
          orderDetails: { order_number: orderId ?? '' },
        };
        const assignmentRequest: EdenredVoucherAssignmentRequestType = {
          ...customerRequestPayload,
          request: edenredRequestData,
        };
        const voucherAssignmentResponse = await EdenredService.edenredVoucherAssignment(assignmentRequest);
        if (voucherAssignmentResponse.status === EdenredStatusEnum.SUCCESS && voucherAssignmentResponse.response) {
          const { data } = voucherAssignmentResponse.response;
          status = RewardsStatusEnum.ASSIGNED;
          const [voucherDetails] = data;
          Object.assign(redemptionDetails, {
            validity: voucherDetails.expiration_date,
            voucherCode: voucherDetails.voucher_ref,
            pinCode: voucherDetails?.pin_code,
            voucherSettlementRef: voucherDetails?.voucher_settlement_ref,
          });
          Object.assign(meta, { xCorrelationId: voucherAssignmentResponse?.xCorrelationId });
        } else {
          const safeToRefund = await this.isSafeToRefund(customerReward.id);
          if (safeToRefund) {
            await this.refundRewardsAssignment(rewardsAssignmentQueue, rewardTransactionId);
          } else {
            rewardsAssignmentQueue.merge({
              processed: true,
              processedAt: DateTime.local(),
              remark: `Edenred returned failure but voucher is already ASSIGNED for Transaction ID ${rewardsAssignmentQueue.transactionId}`,
              error: false,
            });
            await rewardsAssignmentQueue.save();
          }
          return true;
        }
      }

      if (voucher.partner === VoucherPartnerEnum.QWIKCILVER) {
        const qwikCilverData = this.getQwikCilverRequestData(customerProfile, voucher, orderId ?? '');

        // Retry (not a first attempt): reusing the same referenceNo, so
        // reconcile with QwikCilver before issuing a fresh create-order call
        // — the original attempt may have actually succeeded despite an
        // ambiguous/timed-out response, and blindly re-creating risks a
        // second voucher.
        if (existingCustomerRewardForTxn && qwikCilverData.referenceNo) {
          const preRetryStatus = await this.checkQwikCilverStatus({
            referenceNo: qwikCilverData.referenceNo,
            customerRequestPayload,
          });
          if (preRetryStatus.status === RewardsStatusEnum.ASSIGNED && preRetryStatus.data?.cards) {
            const [cardDetails] = preRetryStatus.data.cards;
            this.mapRedemptionDetail(cardDetails, redemptionDetails);
            status = RewardsStatusEnum.ASSIGNED;
          }
        }

        if (status !== RewardsStatusEnum.ASSIGNED) {
          const voucherResponse = await QwikCilverService.qwikCilverVoucherAssignment({
            ...customerRequestPayload,
            request: qwikCilverData,
          });
          if (voucherResponse.success && voucherResponse.response) {
            const voucherAssignmentResponse = voucherResponse.response;
            Object.assign(meta, {
              responseReferenceNo: voucherAssignmentResponse.referenceNo,
              responseOrderId: voucherAssignmentResponse.orderId,
            });

            const statusValue = this.getRewardStatus(voucherAssignmentResponse.status || '');
            if (statusValue === RewardsStatusEnum.ASSIGNED && voucherAssignmentResponse.cards) {
              const [cardDetails] = voucherAssignmentResponse.cards;
              this.mapRedemptionDetail(cardDetails, redemptionDetails);
              status = RewardsStatusEnum.ASSIGNED;
            } else {
              const statusResponse = await this.checkQwikCilverStatus({
                referenceNo: voucherAssignmentResponse.referenceNo || '',
                customerRequestPayload,
              });

              if (statusResponse.status === RewardsStatusEnum.ASSIGNED && statusResponse.data?.cards) {
                const [cardDetails] = statusResponse.data.cards;
                this.mapRedemptionDetail(cardDetails, redemptionDetails);
                status = RewardsStatusEnum.ASSIGNED;
              } else {
                await this.handleQwikCilverFailure(customerReward.id, rewardsAssignmentQueue, rewardTransactionId);
                return true;
              }
            }
          } else {
            const statusResponse = await this.checkQwikCilverStatus({
              referenceNo: qwikCilverData.referenceNo || '',
              customerRequestPayload,
            });
            if (statusResponse.status === RewardsStatusEnum.ASSIGNED && statusResponse.data?.cards) {
              const [cardDetails] = statusResponse.data.cards;
              this.mapRedemptionDetail(cardDetails, redemptionDetails);
              status = RewardsStatusEnum.ASSIGNED;
            } else {
              await this.handleQwikCilverFailure(customerReward.id, rewardsAssignmentQueue, rewardTransactionId);
              return true;
            }
          }
        }
      }

      if (voucher.partner === VoucherPartnerEnum.HUBBLE) {
        const hubbleReferenceId = customerReward.orderId || orderId || '';
        const hubbleRequestData = this.getHubbleRequestData(voucher, hubbleReferenceId);
        let voucherResponse = await HubbleService.hubbleVoucherAssignment({
          ...customerRequestPayload,
          request: hubbleRequestData,
        });
        if (voucherResponse.referenceConsumed) {
          const newOrderId = `novio_${CommonHelper.uniqueString()}`;
          customerReward.merge({ orderId: newOrderId });
          await customerReward.save();
          const retryRequestData = this.getHubbleRequestData(voucher, newOrderId);
          voucherResponse = await HubbleService.hubbleVoucherAssignment({
            ...customerRequestPayload,
            request: retryRequestData,
          });
        }
        if (voucherResponse.success && voucherResponse.response?.vouchers?.length) {
          const [voucherDetails] = voucherResponse.response.vouchers;
          this.mapHubbleRedemptionDetail(voucherDetails, redemptionDetails);
          status = RewardsStatusEnum.ASSIGNED;
        } else {
          await this.refundRewardsAssignment(rewardsAssignmentQueue, rewardTransactionId);
          return true;
        }
      }

      if (status === RewardsStatusEnum.ASSIGNED) {
        // Same-service call now — no HTTP round-trip needed, this is the
        // in-process replacement for RewardServiceBurnClient.complete().
        // customerReward.id is passed through so novio-api's DCB burn-sync
        // handler can reference the real record instead of trying (and
        // always failing) to look it up in its own retired CustomerReward table.
        await RewardsBurnTransactionService.completeRewardPurchaseTransaction(rewardTransactionId, customerReward.id);
      }

      customerReward.merge({
        status,
        redemptionDetails,
        expiryDate: ((): DateTime | undefined => {
          const raw = redemptionDetails?.validity;
          if (!raw) {
            return undefined;
          }
          const str = typeof raw === 'string' ? raw : String((raw as { value?: string })?.value ?? '');
          const dt = DateTime.fromISO(str);
          return dt.isValid ? dt : undefined;
        })(),
        startDate: DateTime.now(),
        meta,
      });
      await customerReward.save();

      rewardsAssignmentQueue.merge({
        processed: true,
        processedAt: DateTime.local(),
        assignmentStatus: RewardsAssignmentStatusEnum.VOUCHER_ASSIGNED,
        error: false,
      });
      await rewardsAssignmentQueue.save();
      return true;
    } catch (error: any) {
      const errorDetails = String(error?.message ?? error);
      await this.storeError(rewardsAssignmentQueueLogId, errorDetails);

      if (customerRewardsId) {
        const existingReward = await CustomerReward.find(customerRewardsId);

        if (existingReward?.status === RewardsStatusEnum.ASSIGNED) {
          rewardsAssignmentQueue.merge({
            processed: true,
            processedAt: DateTime.local(),
            remark: `Voucher already assigned, skipping refund for Transaction ID ${rewardsAssignmentQueue.transactionId}`,
            error: false,
          });
          await rewardsAssignmentQueue.save();
          return true;
        }

        if (existingReward) {
          existingReward.merge({ status: RewardsStatusEnum.FAILED });
          await existingReward.save();
        }
      }

      try {
        await this.refundRewardsAssignment(rewardsAssignmentQueue, resolvedRewardTransactionId);
      } catch (refundError: any) {
        // A failure here (e.g. customer-api unreachable) used to escape this
        // whole method uncaught — caught now so the retry-count/poison-pill
        // decision below still runs instead of the exception silently
        // re-blocking the partition via a different path.
        await this.storeError(
          rewardsAssignmentQueueLogId,
          `${errorDetails} | refund attempt also failed: ${String(refundError?.message ?? refundError)}`,
        );
      }

      // base_kafka_consumer.ts no longer leaves a `false` return uncommitted
      // forever (see its own handleMessage/recordFailureAndCommit) — a
      // false here now gets dead-lettered and the offset still commits
      // immediately, so raw Kafka redelivery is NOT what drives liveAttempts
      // up to MAX_REWARDS_ASSIGNMENT_RETRY_COUNT anymore. That now happens
      // only via `kafka:replay-dead-letters` re-invoking process() for this
      // same row, or a fresh retryOrCreateAssignment trigger. Once liveAttempts
      // does cross the limit, commit anyway (return true) and leave the row
      // FAILED for rewards:assignment-retry to pick up later, same as before.
      const liveAttempts = rewardsAssignmentQueue.retryCount + 1;
      await rewardsAssignmentQueue.merge({ retryCount: liveAttempts }).save();

      if (liveAttempts >= MAX_REWARDS_ASSIGNMENT_RETRY_COUNT) {
        return true;
      }
      return false;
    }
  }

  private async handleQwikCilverFailure(
    customerRewardId: number,
    rewardsAssignmentQueue: RewardsAssignmentQueueLog,
    rewardTransactionId: number | null,
  ): Promise<void> {
    const safeToRefund = await this.isSafeToRefund(customerRewardId);
    if (safeToRefund) {
      await this.refundRewardsAssignment(rewardsAssignmentQueue, rewardTransactionId);
    } else {
      rewardsAssignmentQueue.merge({
        processed: true,
        processedAt: DateTime.local(),
        remark: `QwikCilver returned failure but voucher is already ASSIGNED for Transaction ID ${rewardsAssignmentQueue.transactionId}`,
        error: false,
      });
      await rewardsAssignmentQueue.save();
    }
  }

  private async refundRewardsAssignment(
    rewardsAssignmentQueue: RewardsAssignmentQueueLog,
    rewardTransactionId: number | null,
  ): Promise<void> {
    // Defense-in-depth re-check, even though every current caller already
    // passes through process()'s own COMPLETED guard first — a future
    // caller added here, or a race where the burn completes between that
    // check and this call, must not be able to refund cash for a purchase
    // the reward side already considers done.
    if (rewardTransactionId) {
      const rewardsTransaction = await RewardsTransaction.find(rewardTransactionId);
      if (rewardsTransaction?.status === RewardsTransactionStatusEnum.COMPLETED) {
        rewardsAssignmentQueue.merge({
          processed: true,
          processedAt: DateTime.local(),
          remark: `Reward Transaction already completed for Transaction ID ${rewardsAssignmentQueue.transactionId} — refund refused`,
          error: false,
        });
        await rewardsAssignmentQueue.save();
        return;
      }
    }

    // Payment-domain half (gateway refund + PaymentTransaction update) now
    // goes through customer-api over HTTP — Payment stays owned there.
    const refund = await NovioApiClient.initiateVoucherRefund({
      customerId: rewardsAssignmentQueue.customerId,
      transactionId: rewardsAssignmentQueue.transactionId,
    });

    // Reward-domain half stays local now — same-service calls, no HTTP. Not
    // swallowed silently anymore — the cash side has already moved at this
    // point, so a failure here means the reward side is now out of sync
    // with it; that must be visible (dead-lettered, see base_kafka_consumer
    // handling for where a thrown error ends up) rather than disappearing
    // into a bare .catch(() => undefined).
    if (rewardTransactionId) {
      try {
        await RewardsBurnTransactionService.markRefundInitiated(rewardTransactionId);
      } catch (error) {
        logger.error(
          { err: error, rewardTransactionId, transactionId: rewardsAssignmentQueue.transactionId },
          'markRefundInitiated failed after the cash refund already succeeded — reward side is now out of sync with payment',
        );
      }
    }
    const customerReward = await CustomerReward.query()
      .where({
        transactionId: rewardsAssignmentQueue.transactionId,
        customerId: rewardsAssignmentQueue.customerId,
      })
      .first();
    const isRefundSuccess = refund.refundStatus === 'SUCCESS';

    if (customerReward) {
      customerReward.merge({
        status: isRefundSuccess ? RewardsStatusEnum.REFUND_SUCCESS : RewardsStatusEnum.REFUND_INITIATED,
      });
      await customerReward.save();
    }

    const status = isRefundSuccess
      ? RewardsAssignmentStatusEnum.REFUND_SUCCESS
      : RewardsAssignmentStatusEnum.REFUND_INITIATED;

    rewardsAssignmentQueue.merge({
      processed: true,
      processedAt: DateTime.local(),
      assignmentStatus: status,
      error: false,
    });
    await rewardsAssignmentQueue.save();
  }

  private getQwikCilverRequestData(
    profile: CustomerProfileType,
    voucher: VoucherSnapshotType,
    orderId: string,
  ): CreateOrderRequestDataType {
    const telephone = profile.mobile ? `+91${profile.mobile}` : '';
    return {
      address: {
        firstname: profile.fullName,
        telephone,
        country: 'IN',
        postcode: '400053',
        email: 'dummy@credilio.in',
      },
      billing: {
        firstname: profile.fullName,
        telephone,
        country: 'IN',
        postcode: '400053',
        line1: 'Classic Pentagon, 1001, Western Express Hwy',
        city: 'Mumbai',
        region: 'Maharashtra',
        email: 'dummy@credilio.in',
      },
      payments: [{ amount: voucher.denomination, code: 'svc' }],
      referenceNo: orderId,
      products: [
        {
          price: voucher.denomination,
          qty: 1,
          sku: this.getVoucherProductCode(voucher),
          currency: '356',
        },
      ],
    };
  }

  private mapRedemptionDetail(
    data: QwikCilverCardDetailsType,
    redemptionDetails: RedemptionDetailsType,
  ): RedemptionDetailsType {
    const details: Record<string, unknown> = {};
    for (const [key, label] of Object.entries(data.labels)) {
      details[key] = { label, value: (data as unknown as Record<string, unknown>)[key] };
    }
    details.activationUrl = (data as unknown as Record<string, unknown>).activationUrl;
    Object.assign(redemptionDetails, details);
    return redemptionDetails;
  }

  private getHubbleRequestData(voucher: VoucherSnapshotType, orderId: string): HubbleCreateOrderRequestDataType {
    return {
      productId: this.getVoucherProductCode(voucher),
      referenceId: orderId,
      amount: voucher.denomination,
      denominationDetails: [{ denomination: voucher.denomination, quantity: 1 }],
    };
  }

  private mapHubbleRedemptionDetail(data: HubbleVoucherType, redemptionDetails: RedemptionDetailsType): void {
    Object.assign(redemptionDetails, {
      ...(data.cardNumber && { voucherCode: data.cardNumber }),
      ...(data.cardPin && { pinCode: data.cardPin }),
      validity: data.validTill,
    });
  }

  private getRewardStatus(status: string): RewardsStatusEnum {
    if (status === QwikCilverResponseStatusEnum.COMPLETE) {
      return RewardsStatusEnum.ASSIGNED;
    }
    return RewardsStatusEnum.ASSIGNMENT_IN_PROGRESS;
  }

  private async checkQwikCilverStatus(data: {
    customerRequestPayload: CustomerVoucherRequestType;
    referenceNo: string;
  }): Promise<{ status: RewardsStatusEnum; data?: { cards?: QwikCilverCardDetailsType[] } }> {
    const statusResponse = await QwikCilverService.retryCheckQwikCilverStatus(
      data.referenceNo,
      data.customerRequestPayload,
    );

    if (statusResponse.status === QwikCilverResponseStatusEnum.COMPLETE) {
      const activatedCardResponse = await QwikCilverService.activatedCards(data.customerRequestPayload, {
        orderId: statusResponse.orderId || '',
      });
      if (statusResponse.status) {
        return { status: RewardsStatusEnum.ASSIGNED, data: activatedCardResponse.response };
      }
    }
    return { status: RewardsStatusEnum.FAILED };
  }

  private async isSafeToRefund(customerRewardId: number): Promise<boolean> {
    const reward = await CustomerReward.find(customerRewardId);
    return reward?.status !== RewardsStatusEnum.ASSIGNED;
  }
}

export default new VoucherAssignmentService();
