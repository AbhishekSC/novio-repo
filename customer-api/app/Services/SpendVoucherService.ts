import Database, { TransactionClientContract } from '@ioc:Adonis/Lucid/Database';
import ConflictException from 'App/Exceptions/ConflictException';
import InternalException from 'App/Exceptions/InternalException';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import CustomerSpendVoucher from 'App/Models/CustomerSpendVoucher';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import IdempotencyKey, { IdempotencyProcessingStatusEnum, IdempotencyRequestTypeEnum } from 'App/Models/IdempotencyKey';
import Mobile from 'App/Models/Mobile';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SpendVoucherCode from 'App/Models/SpendVoucherCode';
import SpendVoucherMaster from 'App/Models/SpendVoucherMaster';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import EmailQueue from 'App/Queues/EmailQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import Utils from 'App/Utils/Utils';
import { HttpStatusCode } from 'Contracts/constants/HttpStatusCodes';
import {
  fuelVoucherBanner,
  fuelVoucherDark,
  fuelVoucherLight,
  lockedVoucherIcon,
  minimumSpendThreshold,
  spendVoucherFilterMapping,
  spendWelcomeVouchers,
  welcomeVoucher,
  welcomeVoucherBanner,
  welcomeVoucherDark,
} from 'Contracts/constants/SpendVoucher';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { LenderEnum } from 'Contracts/enums/Lender';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import {
  CustomerSpendVoucherStatusEnum,
  CustomerSpendVoucherStatusTagEnum,
  SpendVoucherCodeStatusEnum,
  SpendVoucherFilterEnum,
  SpendVoucherTypeEnum,
} from 'Contracts/enums/SpendVoucher';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';
import CustomerService from './CustomerService';
import MonitoringService from './MonitoringService';

export type SpendVoucherResponseType = {
  id: number;
  logo: string;
  title: string;
  subTitle: string;
  status: string;
  validTill: string;
  isActiveVoucher: boolean;
  canClaim: boolean;
  tag: string;
  isBordered?: boolean;
  event?: {
    eventName: string;
    analyticsTools: string[];
    eventProperties: {
      buttonName: string;
    };
  };
};

export type SpendVoucherListResponseType = {
  activeVouchers: SpendVoucherResponseType[];
  otherVouchers: SpendVoucherResponseType[];
};

export type SpendVoucherDetailsResponseType = {
  voucherLogo: string;
  title: string;
  voucherTitle: string;
  voucherCode: string | null;
  voucherType: SpendVoucherTypeEnum;
  voucherId: string;
  voucherStatus: CustomerSpendVoucherStatusEnum;
  subText?: string;
  subTitle: string;
  welcomeVouchers?: typeof spendWelcomeVouchers;
  isClaimed: boolean;
  howToRedeem: string[];
  termsAndConditions: string[];
  infoMessage: string;
  cta: CtaActionType;
  isReadyToClaim?: boolean;
};

export type CtaActionType = {
  ctaText?: string;
  screen: CustomerScreenEnum | null;
  target?: OfferBannerTargetEnum | '';
  targetUrl?: string;
  canPop?: boolean;
  nextScreen?: CustomerScreenEnum;
  nextScreenTarget?: OfferBannerTargetEnum | '';
  mode?: string;
  event?: {
    eventName: string;
    analyticsTools: string[];
    eventProperties: {
      buttonName: string;
    };
  };
};

export enum SpendVoucherClaimStatusEnum {
  CLAIMED = 'CLAIMED',
  ALREADY_CLAIMED = 'ALREADY_CLAIMED',
}

export type SpendVoucherClaimResponseType = {
  claimStatus: SpendVoucherClaimStatusEnum;
  voucherMasterId: string;
  customerSpendVoucherId: number;
  voucherCode: string;
  voucherCodeMasked: string;
  assignedAt: string;
  requestId: string;
  idempotentReplay: boolean;
};

type ClaimIdempotencyRecordType = {
  idempotencyRecord: IdempotencyKey;
  isNewRecord: boolean;
};

const MAX_VOUCHERS_PER_MASTER = 6;

const FD_AMOUNT_THRESHOLD = 5000;

class SpendVoucherService {
  private isUniqueConstraintViolation(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    return 'code' in error && (error as { code?: string }).code === '23505';
  }

  private formatDisplayDate(date: DateTime | null): string {
    if (!date) {
      return '';
    }
    return date.toFormat('dd LLLL yyyy').toLowerCase();
  }

  public async CustomerSpendVoucher({
    mobile,
    page,
    limit,
    filter,
  }: {
    mobile: Mobile;
    page: number;
    limit: number;
    filter?: SpendVoucherFilterEnum;
  }): Promise<SpendVoucherListResponseType> {
    const customer = await CustomerService.getCustomer({ mobile });

    const selectedFilter = filter ?? SpendVoucherFilterEnum.ALL;
    const statusFilter = spendVoucherFilterMapping[selectedFilter] ?? undefined;

    const data = await CustomerSpendVoucher.query()
      .where('customer_id', customer.id)
      .whereNot('status', CustomerSpendVoucherStatusEnum.CANCELLED)
      .if(statusFilter, (query) => query.where('status', statusFilter as CustomerSpendVoucherStatusEnum))
      .orderBy('created_at', 'asc')
      .paginate(page || 1, limit || 20);

    const now = DateTime.now();
    const vouchers = data.all();

    if (!vouchers.length) {
      return { activeVouchers: [], otherVouchers: [] };
    }

    const masterIds = [...new Set(vouchers.map((v) => v.spendVoucherMasterId))];
    const masters = await SpendVoucherMaster.query().whereIn('id', masterIds);
    const masterMap = new Map(masters.map((m) => [m.id, m]));

    const availableMasterIds = await this.getAvailableMasterIds(masters);

    let lockedFuelVoucherCount = 0;
    const voucherData: SpendVoucherResponseType[] = vouchers.map((voucher) => {
      const master = masterMap.get(voucher.spendVoucherMasterId);
      const isVoucherCodeAvailable = availableMasterIds.has(voucher.spendVoucherMasterId);

      if (
        voucher.status === CustomerSpendVoucherStatusEnum.LOCKED &&
        voucher.voucherType === SpendVoucherTypeEnum.FUEL
      ) {
        lockedFuelVoucherCount++;
      }

      const { tag, subTitle, isActiveVoucher, isBordered } = this.resolveVoucherDisplayState(
        voucher,
        now,
        master,
        isVoucherCodeAvailable,
        lockedFuelVoucherCount,
      );

      return {
        id: voucher.id,
        logo: this.resolveVoucherLogo(voucher, master, isActiveVoucher, now),
        title:
          master?.voucherTitle ||
          (voucher.voucherType === SpendVoucherTypeEnum.FUEL ? 'Fuel Voucher' : 'Welcome Voucher'),
        subTitle,
        status: voucher.status,
        validTill: voucher.expiryDate ? voucher.expiryDate.toFormat('yyyy-MM-dd') : '',
        canClaim: isActiveVoucher,
        tag,
        isActiveVoucher,
        isBordered,
        event: {
          eventName: 'button_clicked',
          analyticsTools: ['MIX_PANEL'],
          eventProperties: {
            buttonName: 'View Voucher',
            tag,
            voucherId: voucher.id,
            benefitCode: voucher.benefitCode,
          },
        },
      };
    });

    if (selectedFilter === SpendVoucherFilterEnum.ACTIVE) {
      return { activeVouchers: voucherData.filter((v) => v.isActiveVoucher), otherVouchers: [] };
    }

    return {
      activeVouchers: voucherData.filter((v) => v.isActiveVoucher),
      otherVouchers: this.sortDoneVouchersLast(voucherData.filter((v) => !v.isActiveVoucher)),
    };
  }

  /**
   * Stable-sorts CLAIMED and LAPSED (expired-unclaimed QUALIFIED, or the dead EXPIRED status)
   * vouchers to the end of the list, keeping created_at order otherwise intact — these are done/
   * no longer actionable, so they shouldn't crowd out vouchers still awaiting action.
   */
  private sortDoneVouchersLast(vouchers: SpendVoucherResponseType[]): SpendVoucherResponseType[] {
    const isDone = (voucher: SpendVoucherResponseType): boolean =>
      voucher.status === CustomerSpendVoucherStatusEnum.CLAIMED ||
      voucher.tag === CustomerSpendVoucherStatusTagEnum.LAPSED;

    return [...vouchers].sort((a, b) => Number(isDone(a)) - Number(isDone(b)));
  }

  private async getAvailableMasterIds(masters: SpendVoucherMaster[]): Promise<Set<string>> {
    const results = await Promise.all(
      masters.map(async (master) => {
        const hasStock = await this.checkVoucherCodeStock(master.id, master.voucherValidityDays);
        return hasStock ? master.id : null;
      }),
    );

    return new Set(results.filter((id): id is string => id !== null));
  }

  private resolveVoucherDisplayState(
    voucher: CustomerSpendVoucher,
    now: DateTime,
    master: SpendVoucherMaster | undefined,
    isVoucherCodeAvailable: boolean,
    lockedFuelVoucherCount: number,
  ): { tag: string; subTitle: string; isActiveVoucher: boolean; isBordered: boolean } {
    let tag = '';
    let subTitle = '';
    let isActiveVoucher = false;
    let isBordered = true;

    switch (voucher.status) {
      case CustomerSpendVoucherStatusEnum.LOCKED: {
        ({ tag, subTitle } = this.resolveLockedVoucherState(
          voucher,
          now,
          master?.minimumMonthlySpendAmount ?? minimumSpendThreshold,
          lockedFuelVoucherCount,
        ));
        break;
      }

      case CustomerSpendVoucherStatusEnum.QUALIFIED: {
        if (voucher.expiryDate < now) {
          tag = CustomerSpendVoucherStatusTagEnum.LAPSED;
          subTitle = `Expired on ${this.formatDisplayDate(voucher.expiryDate)}`;
          isBordered = false;
        } else if (!isVoucherCodeAvailable) {
          tag = CustomerSpendVoucherStatusTagEnum.REWARD_RESERVED;
          subTitle = `Qualified, Stock unavailable`;
        } else {
          isActiveVoucher = true;
          tag = CustomerSpendVoucherStatusTagEnum.REWARDS_CONFIRMED;
          subTitle = `Qualified, Preparing voucher`;
        }
        break;
      }

      case CustomerSpendVoucherStatusEnum.CLAIMED: {
        tag = CustomerSpendVoucherStatusTagEnum.REWARD_CLAIMED;
        subTitle = `Redeemed on ${this.formatDisplayDate(voucher.claimedAt ?? voucher.updatedAt)}`;
        isBordered = false;
        break;
      }

      case CustomerSpendVoucherStatusEnum.EXPIRED: {
        tag = CustomerSpendVoucherStatusTagEnum.LAPSED;
        subTitle = `Expired on ${this.formatDisplayDate(voucher.expiryDate)}`;
        isBordered = false;
        break;
      }

      case CustomerSpendVoucherStatusEnum.NOT_QUALIFIED: {
        tag = CustomerSpendVoucherStatusTagEnum.NOT_ELIGIBLE;
        subTitle = `Spend Criteria not met`;
        break;
      }
    }

    return { tag, subTitle, isActiveVoucher, isBordered };
  }

  private resolveVoucherLogo(
    voucher: CustomerSpendVoucher,
    master: SpendVoucherMaster | undefined,
    isActiveVoucher: boolean,
    now: DateTime,
  ): string {
    const voucherType = master?.voucherType ?? voucher.voucherType;
    const isShopping = voucherType === SpendVoucherTypeEnum.SHOPPING;

    if (isActiveVoucher) {
      return isShopping ? welcomeVoucher : fuelVoucherLight;
    }

    const isDarkStatus =
      [
        CustomerSpendVoucherStatusEnum.CLAIMED,
        CustomerSpendVoucherStatusEnum.EXPIRED,
        CustomerSpendVoucherStatusEnum.NOT_QUALIFIED,
      ].includes(voucher.status) ||
      (voucher.status === CustomerSpendVoucherStatusEnum.QUALIFIED && voucher.expiryDate < now);

    if (isDarkStatus) {
      return isShopping ? welcomeVoucherDark : fuelVoucherDark;
    }

    return lockedVoucherIcon;
  }

  public async assignSpendVoucherToCardIssuedCustomer({
    customerId,
    cardIssuedDate,
    fdAmount,
    lender,
  }: {
    customerId: number;
    cardIssuedDate?: DateTime | string | Date | null;
    fdAmount: number;
    lender?: LenderEnum;
  }): Promise<void> {
    const customer = await CustomerService.getCustomer({ customerId });
    let resolvedCardIssuedDate = Utils.parseDateTime(cardIssuedDate);

    if (!resolvedCardIssuedDate) {
      if (lender === LenderEnum.SBM) {
        const sbmLeadDetail = await SbmCustomerDetail.query().where('customer_id', customerId).first();
        const sbmCardIssuedDate = sbmLeadDetail?.cardIssuedDate;

        resolvedCardIssuedDate = Utils.parseDateTime(sbmCardIssuedDate);
      } else if (lender === LenderEnum.DCB_NOVIO) {
        const dcbLeadDetail = await DcbCustomerDetail.query().where('customer_id', customerId).first();
        const dcbCardIssuedDate = dcbLeadDetail?.cardIssuedDate;

        resolvedCardIssuedDate = Utils.parseDateTime(dcbCardIssuedDate);
      }
    }

    if (!resolvedCardIssuedDate) {
      return;
    }

    const normalizedCardIssuedDate = resolvedCardIssuedDate.startOf('day');

    try {
      await Database.transaction(async (trx) => {
        const existingVoucher = await CustomerSpendVoucher.query({ client: trx })
          .where('customer_id', customer.id)
          .whereIn('voucher_type', [SpendVoucherTypeEnum.FUEL, SpendVoucherTypeEnum.SHOPPING])
          .first();

        if (existingVoucher) {
          return;
        }

        const entries = await this.buildSpendVoucherEntries({
          trx,
          customerId: customer.id,
          fdAmount,
          anchorDate: normalizedCardIssuedDate,
        });

        await CustomerSpendVoucher.createMany(entries, { client: trx });
      });
    } catch (error) {
      if (this.isUniqueConstraintViolation(error)) {
        return;
      }

      throw error;
    }
  }

  /**
   * Resolves the SHOPPING (welcome) + FUEL voucher masters for the given fdAmount and builds the
   * LOCKED row(s) to insert, anchored on anchorDate. Used by fresh assignment.
   */
  private async buildSpendVoucherEntries({
    trx,
    customerId,
    fdAmount,
    anchorDate,
  }: {
    trx: TransactionClientContract;
    customerId: number;
    fdAmount: number;
    anchorDate: DateTime;
  }): Promise<Partial<CustomerSpendVoucher>[]> {
    const TOTAL_MONTHS = fdAmount < FD_AMOUNT_THRESHOLD ? 3 : 6;

    const [welcomeVoucherMaster, fuelVoucherMaster] = await Promise.all([
      SpendVoucherMaster.query({ client: trx })
        .where('voucher_type', SpendVoucherTypeEnum.SHOPPING)
        .where('is_active', true)
        .where('min_fd_amount', '<=', fdAmount)
        .orderBy('min_fd_amount', 'desc')
        .first(),
      SpendVoucherMaster.query({ client: trx })
        .where('voucher_type', SpendVoucherTypeEnum.FUEL)
        .where('is_active', true)
        .where('min_fd_amount', '<=', fdAmount)
        .orderBy('min_fd_amount', 'desc')
        .first(),
    ]);

    if (!welcomeVoucherMaster || !fuelVoucherMaster) {
      throw new InternalException('Spend voucher master configuration missing', 'E_SPEND_VOUCHER_CONFIG_MISSING');
    }

    return this.buildVoucherRows({
      customerId,
      anchorDate,
      totalMonths: TOTAL_MONTHS,
      welcomeVoucherMasterId: welcomeVoucherMaster.id,
      fuelVoucherMasterId: fuelVoucherMaster.id,
    });
  }

  /**
   * Builds the welcome (SHOPPING) + N monthly FUEL LOCKED rows for a resolved pair of masters,
   * anchored on anchorDate. Pure row/date math, shared by fresh assignment and reassignment.
   * `includeWelcome`/`excludeMonthIndices` let a reassignment skip months already covered by a
   * relabeled CLAIMED row instead of double-granting them.
   */
  private buildVoucherRows({
    customerId,
    anchorDate,
    totalMonths,
    welcomeVoucherMasterId,
    fuelVoucherMasterId,
    includeWelcome = true,
    excludeMonthIndices,
  }: {
    customerId: number;
    anchorDate: DateTime;
    totalMonths: number;
    welcomeVoucherMasterId: string;
    fuelVoucherMasterId: string;
    includeWelcome?: boolean;
    excludeMonthIndices?: Set<number>;
  }): Partial<CustomerSpendVoucher>[] {
    type VoucherRowType = {
      customerId: number;
      isQualified: boolean;
      voucherType: SpendVoucherTypeEnum;
      status: CustomerSpendVoucherStatusEnum;
      spendVoucherMasterId: string;
      benefitCode: string;
      startDate: DateTime;
      endDate: DateTime;
    };

    const fuelBenefitCode = 'FV_100';
    const welcomeBenefitCode = 'WELCOME';
    const DAYS_PER_PERIOD = 30;

    const firstMonthStartDate = anchorDate;
    const firstMonthEndDate = firstMonthStartDate.plus({ days: DAYS_PER_PERIOD });

    const welcomeOffer: VoucherRowType | null = includeWelcome
      ? {
          customerId,
          isQualified: false,
          voucherType: SpendVoucherTypeEnum.SHOPPING,
          status: CustomerSpendVoucherStatusEnum.LOCKED,
          spendVoucherMasterId: welcomeVoucherMasterId,
          benefitCode: welcomeBenefitCode,
          startDate: firstMonthStartDate,
          endDate: firstMonthEndDate,
        }
      : null;

    const entries = Array.from({ length: totalMonths }, (_, index): VoucherRowType | null => {
      const monthIndex = index + 1;

      if (excludeMonthIndices?.has(monthIndex)) {
        return null;
      }

      const startDate = anchorDate.plus({ days: index * DAYS_PER_PERIOD });
      const endDate = startDate.plus({ days: DAYS_PER_PERIOD });

      return {
        customerId,
        isQualified: false,
        voucherType: SpendVoucherTypeEnum.FUEL,
        status: CustomerSpendVoucherStatusEnum.LOCKED,
        spendVoucherMasterId: fuelVoucherMasterId,
        benefitCode: `${fuelBenefitCode}_${monthIndex}`,
        startDate,
        endDate,
      };
    }).filter((entry): entry is VoucherRowType => entry !== null);

    return welcomeOffer ? [welcomeOffer, ...entries] : entries;
  }

  /**
   * Extracts the month index from a `FV_100_{n}` fuel benefit code (e.g. 'FV_100_5' -> 5).
   * Returns null if the code doesn't match that shape (e.g. the 'WELCOME' benefit code).
   */
  private parseFuelBenefitCodeMonthIndex(benefitCode: string | null): number | null {
    const match = benefitCode ? /^FV_100_(\d+)$/.exec(benefitCode) : null;

    return match ? Number(match[1]) : null;
  }

  /**
   * Corrects a customer's spend voucher assignment that was created from a wrong fdAmount.
   * Existing LOCKED/QUALIFIED/NOT_QUALIFIED rows are marked CANCELLED (never deleted, preserving
   * history) and a fresh set is created for the corrected totalMonths tier, anchored on startDate
   * (or, if not given, on the earliest startDate among the existing rows — i.e. the original
   * card-issued anchor date).
   *
   * A QUALIFIED or CLAIMED voucher's real-world value doesn't change (all active FUEL masters pay
   * the same amount; they only differ in total redemption count), so when its month index still
   * fits inside the corrected totalMonths, it's relabeled in place (spendVoucherMasterId only —
   * status/isQualified/qualifiedAt/expiryDate/claimedAt/spendVoucherCodeId/benefitCode untouched)
   * rather than cancelled, and that month is excluded from the freshly created rows. Cancelling a
   * QUALIFIED row instead would silently claw back spend criteria the customer has already met
   * (real evaluation, already-fired "assigned" analytics) and reset it to a fresh, unevaluated
   * LOCKED voucher — effectively taking back an earned entitlement, not just correcting a label.
   *
   * If any QUALIFIED/CLAIMED row's month index exceeds the corrected totalMonths, the customer
   * already earned (QUALIFIED) or redeemed (CLAIMED) more than the corrected entitlement — that's
   * a write-off/claw-back decision, not a data fix, so the whole reassignment is rejected for
   * manual review (CLAIMED takes priority in the error, since it represents a real-world
   * redemption rather than just an earned-but-unclaimed entitlement).
   */
  public async reassignSpendVoucherForCustomer({
    customerId,
    totalMonths,
    startDate,
  }: {
    customerId: number;
    totalMonths: number;
    startDate?: DateTime | string | Date;
  }): Promise<{ cancelledVoucherIds: number[]; relabeledVoucherIds: number[]; createdCount: number }> {
    const customer = await CustomerService.getCustomer({ customerId });

    if (!Number.isInteger(totalMonths) || totalMonths <= 0) {
      throw new UnProcessableException('totalMonths must be a positive integer', 'E_INVALID_TOTAL_MONTHS');
    }

    let explicitAnchorDate: DateTime | undefined;

    if (startDate) {
      explicitAnchorDate = Utils.parseDateTime(startDate)?.startOf('day');

      if (!explicitAnchorDate) {
        throw new UnProcessableException('startDate must be a valid date', 'E_INVALID_START_DATE');
      }
    }

    return Database.transaction(async (trx) => {
      const existingVouchers = await CustomerSpendVoucher.query({ client: trx })
        .where('customer_id', customer.id)
        .whereIn('voucher_type', [SpendVoucherTypeEnum.FUEL, SpendVoucherTypeEnum.SHOPPING])
        .forUpdate();

      if (!existingVouchers.length) {
        throw new UnProcessableException(
          'No existing spend voucher assignment found for this customer to reassign',
          'E_SPEND_VOUCHER_REASSIGN_NOT_FOUND',
        );
      }

      const progressedVouchers = existingVouchers.filter(
        (voucher) =>
          voucher.status === CustomerSpendVoucherStatusEnum.CLAIMED ||
          voucher.status === CustomerSpendVoucherStatusEnum.QUALIFIED,
      );

      const isOverEntitled = (voucher: CustomerSpendVoucher): boolean => {
        if (voucher.voucherType !== SpendVoucherTypeEnum.FUEL) {
          return false;
        }

        const monthIndex = this.parseFuelBenefitCodeMonthIndex(voucher.benefitCode);

        return monthIndex === null || monthIndex > totalMonths;
      };

      const overEntitledClaimedVouchers = progressedVouchers.filter(
        (voucher) => voucher.status === CustomerSpendVoucherStatusEnum.CLAIMED && isOverEntitled(voucher),
      );

      if (overEntitledClaimedVouchers.length) {
        throw new ConflictException(
          `Customer already claimed fuel voucher(s) beyond the corrected ${totalMonths}-month entitlement ` +
            `(benefitCodes: ${overEntitledClaimedVouchers.map((voucher) => voucher.benefitCode).join(', ')}) — ` +
            'this is a real over-payment already redeemed and needs a manual write-off/claw-back decision',
          'E_SPEND_VOUCHER_OVER_ENTITLED_ALREADY_CLAIMED',
        );
      }

      const overEntitledQualifiedVouchers = progressedVouchers.filter(
        (voucher) => voucher.status === CustomerSpendVoucherStatusEnum.QUALIFIED && isOverEntitled(voucher),
      );

      if (overEntitledQualifiedVouchers.length) {
        throw new ConflictException(
          `Customer already qualified for fuel voucher(s) beyond the corrected ${totalMonths}-month entitlement ` +
            `(benefitCodes: ${overEntitledQualifiedVouchers.map((voucher) => voucher.benefitCode).join(', ')}) — ` +
            'this is an already-earned entitlement beyond the correction and needs a manual claw-back decision',
          'E_SPEND_VOUCHER_OVER_ENTITLED_ALREADY_QUALIFIED',
        );
      }

      const anchorDate =
        explicitAnchorDate ??
        existingVouchers
          .reduce(
            (earliest, voucher) => (voucher.startDate < earliest ? voucher.startDate : earliest),
            existingVouchers[0].startDate,
          )
          .startOf('day');

      const [welcomeVoucherMaster, fuelVoucherMaster] = await Promise.all([
        SpendVoucherMaster.query({ client: trx })
          .where('voucher_type', SpendVoucherTypeEnum.SHOPPING)
          .where('is_active', true)
          .orderBy('min_fd_amount', 'asc')
          .first(),
        SpendVoucherMaster.query({ client: trx })
          .where('voucher_type', SpendVoucherTypeEnum.FUEL)
          .where('is_active', true)
          .where('max_redemption_limit', totalMonths)
          .first(),
      ]);

      if (!welcomeVoucherMaster || !fuelVoucherMaster) {
        throw new InternalException(
          `No active spend voucher master configured for ${totalMonths} month(s)`,
          'E_SPEND_VOUCHER_CONFIG_MISSING',
        );
      }

      const relabeledVoucherIds: number[] = [];

      for (const voucher of progressedVouchers) {
        const correctedMasterId =
          voucher.voucherType === SpendVoucherTypeEnum.FUEL ? fuelVoucherMaster.id : welcomeVoucherMaster.id;

        if (voucher.spendVoucherMasterId !== correctedMasterId) {
          voucher.spendVoucherMasterId = correctedMasterId;
          await voucher.useTransaction(trx).save();
          relabeledVoucherIds.push(voucher.id);
        }
      }

      const cancelledVoucherIds = existingVouchers
        .filter(
          (voucher) =>
            voucher.status !== CustomerSpendVoucherStatusEnum.CLAIMED &&
            voucher.status !== CustomerSpendVoucherStatusEnum.QUALIFIED,
        )
        .map((voucher) => voucher.id);

      if (cancelledVoucherIds.length) {
        await CustomerSpendVoucher.query({ client: trx })
          .whereIn('id', cancelledVoucherIds)
          .update({ status: CustomerSpendVoucherStatusEnum.CANCELLED });
      }

      const progressedFuelMonthIndices = new Set(
        progressedVouchers
          .filter((voucher) => voucher.voucherType === SpendVoucherTypeEnum.FUEL)
          .map((voucher) => this.parseFuelBenefitCodeMonthIndex(voucher.benefitCode))
          .filter((monthIndex): monthIndex is number => monthIndex !== null),
      );
      const hasProgressedWelcome = progressedVouchers.some(
        (voucher) => voucher.voucherType === SpendVoucherTypeEnum.SHOPPING,
      );

      const entries = this.buildVoucherRows({
        customerId: customer.id,
        anchorDate,
        totalMonths,
        welcomeVoucherMasterId: welcomeVoucherMaster.id,
        fuelVoucherMasterId: fuelVoucherMaster.id,
        includeWelcome: !hasProgressedWelcome,
        excludeMonthIndices: progressedFuelMonthIndices,
      });

      if (entries.length) {
        await CustomerSpendVoucher.createMany(entries, { client: trx });
      }

      return { cancelledVoucherIds, relabeledVoucherIds, createdCount: entries.length };
    });
  }

  private resolveLockedVoucherState(
    voucher: CustomerSpendVoucher,
    now: DateTime,
    spendThreshold: number,
    lockedFuelVoucherCount?: number,
  ): { tag: CustomerSpendVoucherStatusTagEnum; subTitle: string; subText?: string; infoMessage?: string } {
    if (voucher.isQualified === false && voucher.endDate.plus({ days: 60 }) < now) {
      return {
        tag: CustomerSpendVoucherStatusTagEnum.NOT_ELIGIBLE,
        subTitle: `Spend Criteria not met`,
        subText: `You spent less than the requirement - bit short this time.`,
        infoMessage: `You spent less than the requirement - bit short this time.`,
      };
    }

    if (voucher.isQualified === false && voucher.endDate.plus({ days: 60 }) >= now && voucher.endDate < now) {
      return {
        tag: CustomerSpendVoucherStatusTagEnum.UNDER_REVIEW,
        subTitle: `Evaluating, usually takes 60 days`,
        subText: `Your spends are being evaluated. Results will be available shortly.`,
        infoMessage: `Your spends are being evaluated. Results will be available shortly.`,
      };
    }

    if (voucher.startDate <= now) {
      return {
        tag: CustomerSpendVoucherStatusTagEnum.IN_PROGRESS,
        subTitle: `spend ₹${spendThreshold} to unlock this voucher`,
        subText: `Spend ${spendThreshold} between ${voucher.startDate.toFormat(
          'dd MMM',
        )} and ${voucher.endDate.toFormat('dd MMM')}`,
        infoMessage: `Spend ###₹${spendThreshold}### between ###${voucher.startDate.toFormat(
          'dd MMM',
        )} - ${voucher.endDate.toFormat('dd MMM')}### to unlock this voucher.`,
      };
    }

    if (voucher.isQualified === null) {
      const reviewWindowPassed = voucher.endDate.plus({ days: 60 }) < now;

      return reviewWindowPassed
        ? {
            tag: CustomerSpendVoucherStatusTagEnum.NOT_ELIGIBLE,
            subTitle: `Spend Criteria not met`,
            subText: `You spent less than the requirement - bit short this time.`,
            infoMessage: `You spent less than the requirement - bit short this time.`,
          }
        : {
            tag: CustomerSpendVoucherStatusTagEnum.UNDER_REVIEW,
            subTitle: `Evaluating, usually takes 60 days`,
            subText: `Your spends are being evaluated. Results will be available shortly.`,
            infoMessage: `Your spends are being evaluated. Results will be available shortly.`,
          };
    }

    return {
      tag: CustomerSpendVoucherStatusTagEnum.LOCKED,
      subTitle:
        lockedFuelVoucherCount === 1
          ? `will unlock next month`
          : `will unlock in ${voucher.startDate.toFormat('MMMM')}`,
      subText: `will unlock on ${voucher.startDate.toFormat('dd MMM')}`,
      infoMessage: `Spend ###₹${spendThreshold}### between ###${voucher.startDate.toFormat(
        'dd MMM',
      )} - ${voucher.endDate.toFormat('dd MMM')}### to unlock this voucher.`,
    };
  }

  public async CustomerSpendVoucherDetail({
    mobile,
    customerSpendVoucherId,
  }: {
    mobile: Mobile;
    customerSpendVoucherId: number;
  }): Promise<SpendVoucherDetailsResponseType | null> {
    const customer = await CustomerService.getCustomer({ mobile });

    const voucher = await CustomerSpendVoucher.query()
      .where('id', customerSpendVoucherId)
      .where('customer_id', customer.id)
      .first();
    if (!voucher) {
      return null;
    }

    const spendVoucherMaster = await SpendVoucherMaster.find(voucher.spendVoucherMasterId);

    const now = DateTime.now();

    const welcomeVouchers =
      spendVoucherMaster?.voucherType === SpendVoucherTypeEnum.SHOPPING ? spendWelcomeVouchers : [];

    const isVoucherCodeAvailable = spendVoucherMaster
      ? await this.checkVoucherCodeStock(spendVoucherMaster.id, spendVoucherMaster?.voucherValidityDays)
      : false;

    let title = '';
    let subTitle: string;
    let subText: string | undefined;
    let infoMessage: string | undefined;
    let isClaimed = false;
    let isReadyToClaim = false;
    const cta: CtaActionType = {
      ctaText: `Generate Code`,
      target: OfferBannerTargetEnum.INAPP,
      screen: null,
      event: {
        eventName: 'button_clicked',
        analyticsTools: ['MIX_PANEL'],
        eventProperties: {
          buttonName: 'Generate Code',
        },
      },
    };

    let voucherCode = 'XXXXXX';

    if (voucher.voucherType === SpendVoucherTypeEnum.SHOPPING) {
      title = `Welcome benefits worth ₹5,000`;
    } else if (voucher.voucherType === SpendVoucherTypeEnum.FUEL) {
      title = `Fuel e-Voucher worth ₹100`;
    } else {
      title = `Voucher worth ₹${spendVoucherMaster?.voucherBenefit}`;
    }

    switch (voucher.status) {
      case CustomerSpendVoucherStatusEnum.LOCKED: {
        const resolved = this.resolveLockedVoucherState(
          voucher,
          now,
          spendVoucherMaster?.minimumMonthlySpendAmount ?? minimumSpendThreshold,
          0,
        );
        subTitle = resolved.subTitle;
        subText = resolved.subText;
        infoMessage = resolved.infoMessage;

        break;
      }

      case CustomerSpendVoucherStatusEnum.QUALIFIED: {
        subTitle = '';
        if (voucher?.expiryDate && voucher.expiryDate < now) {
          subText = `Your claim window has closed — this reward is no longer available`;
          infoMessage = `Your claim window has closed — this reward is no longer available`;
        } else if (!isVoucherCodeAvailable) {
          subText = `You've qualified! We're finalizing your reward — you'll be notified the moment it's ready.`;
          infoMessage = `You've qualified! We're finalizing your reward — you'll be notified the moment it's ready.`;
        } else {
          subText = `Your reward is ready — claim by ${voucher.expiryDate.toFormat('dd MMM yyyy')}`;
          infoMessage = `Your reward is ready — claim by ###${voucher.expiryDate.toFormat('dd MMM yyyy')}###`;
          cta.screen = CustomerScreenEnum.SPEND_VOUCHER_REDEMPTION_SCREEN;
          isReadyToClaim = true;
        }
        break;
      }

      case CustomerSpendVoucherStatusEnum.CLAIMED: {
        isClaimed = true;
        const claimDate = this.formatDisplayDate(voucher.claimedAt ?? voucher.updatedAt);
        subTitle = `Redeemed on ${claimDate}`;

        if (voucher.spendVoucherCodeId) {
          await voucher.load('claimedSpendVoucherCode');
          voucherCode = voucher.claimedSpendVoucherCode?.voucherCode ?? 'XXXXXX';
        } else {
          await voucher.load('spendVoucherCode');
          voucherCode = voucher.spendVoucherCode?.voucherCode ?? 'XXXXXX';
        }
        break;
      }

      case CustomerSpendVoucherStatusEnum.EXPIRED: {
        subTitle = `Expired on ${this.formatDisplayDate(voucher.expiryDate)}`;
        break;
      }

      case CustomerSpendVoucherStatusEnum.NOT_QUALIFIED: {
        subTitle = `Spend Criteria not met`;
        break;
      }

      default: {
        subTitle = '';
      }
    }

    return {
      voucherLogo: voucher.voucherType === SpendVoucherTypeEnum.FUEL ? fuelVoucherBanner : welcomeVoucherBanner,
      title,
      voucherId: voucher.spendVoucherMasterId,
      voucherType: voucher.voucherType,
      voucherTitle: spendVoucherMaster?.voucherTitle ?? '',
      voucherCode,
      voucherStatus: voucher.status,
      subTitle,
      subText,
      welcomeVouchers: welcomeVouchers.length > 0 ? welcomeVouchers : undefined,
      isClaimed,
      isReadyToClaim,
      howToRedeem: spendVoucherMaster?.steps?.points ?? [],
      termsAndConditions: spendVoucherMaster?.termsAndConditions?.points ?? [],
      infoMessage: infoMessage ?? '',
      cta,
    };
  }

  public async checkVoucherCodeStock(spendVoucherMasterId: string, validityDays: number): Promise<boolean> {
    const now = DateTime.now();
    const minValidDate = now.plus({ days: validityDays }).toISODate();
    const availableCodes = await SpendVoucherCode.query()
      .where(SpendVoucherCode.queryColumn('spendVoucherMasterId'), spendVoucherMasterId)
      .where(SpendVoucherCode.queryColumn('status'), SpendVoucherCodeStatusEnum.UNASSIGNED)
      .where(SpendVoucherCode.queryColumn('vendorExpiryDate'), '>=', minValidDate)
      .first();

    return availableCodes !== null;
  }

  public async claimSpendVoucher({
    customerId,
    customerSpendVoucherId,
  }: {
    customerId: number;
    customerSpendVoucherId: number;
  }): Promise<SpendVoucherClaimResponseType> {
    const startTime = process.hrtime.bigint();

    const isCardIssuedUser = await CustomerService.hasCardIssued(customerId);

    if (!isCardIssuedUser) {
      throw new Error(`Customer is not a card issued user`);
    }

    const requestedVoucher = await CustomerSpendVoucher.query()
      .where('id', customerSpendVoucherId)
      .where('customer_id', customerId)
      .first();

    if (!requestedVoucher) {
      throw new UnProcessableException('Voucher not found for customer', 'E_SPEND_VOUCHER_NOT_FOUND');
    }

    const isAlreadyClaimed = requestedVoucher.status === CustomerSpendVoucherStatusEnum.CLAIMED;

    if (
      requestedVoucher.status !== CustomerSpendVoucherStatusEnum.QUALIFIED &&
      requestedVoucher.status !== CustomerSpendVoucherStatusEnum.CLAIMED
    ) {
      throw new UnProcessableException('Customer is not eligible to claim this voucher', 'E_SPEND_VOUCHER_INELIGIBLE');
    }

    // Idempotency key strategy: deterministic key per claim row/period.
    const idempotencyKey = `spend_voucher_claim:${customerSpendVoucherId}`;

    const voucherMasterId = requestedVoucher.spendVoucherMasterId;

    // cheap pre-check (revalidated inside the transaction).
    if (!isAlreadyClaimed) {
      const preCheckMaster = await SpendVoucherMaster.query()
        .where('id', voucherMasterId)
        .where('is_active', true)
        .first();
      if (!preCheckMaster) {
        throw new UnProcessableException('Campaign has expired or is inactive', 'E_SPEND_VOUCHER_CAMPAIGN_EXPIRED');
      }

      const redemptionExpiry = requestedVoucher.qualifiedAt.plus({
        days: preCheckMaster.voucherValidityDays,
      });

      if (DateTime.now() > redemptionExpiry) {
        throw new UnProcessableException('Voucher Redemption Period Expired', 'E_SPEND_VOUCHER_EXPIRED');
      }

      // previously assigned voucher code stock check (revalidated inside the transaction).
      const [{ count }] = await CustomerSpendVoucher.query()
        .pojo<CountType>()
        .count('*')
        .where('customer_id', customerId)
        .where('spend_voucher_master_id', voucherMasterId);

      if (count > MAX_VOUCHERS_PER_MASTER) {
        throw new UnProcessableException(
          'Customer has already claimed the maximum number of vouchers',
          'E_SPEND_VOUCHER_MAX_CLAIMED',
        );
      }

      const preCheckStock = await this.checkVoucherCodeStock(voucherMasterId, preCheckMaster.voucherValidityDays);
      if (!preCheckStock) {
        throw new UnProcessableException('No stock available for this voucher campaign', 'E_SPEND_VOUCHER_NO_STOCK');
      }
    }

    try {
      const response = await Database.transaction(async (trx) => {
        const now = DateTime.now();

        // Lock/create idempotency row first so concurrent requests cannot both proceed.
        const { idempotencyRecord, isNewRecord } = await this.getOrCreateClaimIdempotencyRecord({
          customerId,
          customerSpendVoucherId,
          idempotencyKey,
          trx,
        });

        if (
          idempotencyRecord.processingStatus === IdempotencyProcessingStatusEnum.SUCCEEDED &&
          idempotencyRecord.responseData
        ) {
          const replayResponse = idempotencyRecord.responseData as SpendVoucherClaimResponseType;
          return {
            ...replayResponse,
            idempotentReplay: true,
          };
        }

        if (idempotencyRecord.processingStatus === IdempotencyProcessingStatusEnum.IN_PROGRESS && !isNewRecord) {
          throw new ConflictException(
            'Claim is already being processed for this request id',
            'E_SPEND_VOUCHER_CLAIM_IN_PROGRESS',
          );
        }

        if (!isNewRecord) {
          idempotencyRecord.processingStatus = IdempotencyProcessingStatusEnum.IN_PROGRESS;
          idempotencyRecord.referenceId = customerSpendVoucherId.toString();
          idempotencyRecord.responseStatusCode = HttpStatusCode.CONFLICT;
          await idempotencyRecord.useTransaction(trx).save();
        }

        const lockedVoucher = await CustomerSpendVoucher.query()
          .where('id', customerSpendVoucherId)
          .where('customer_id', customerId)
          .useTransaction(trx)
          .forUpdate()
          .first();

        if (!lockedVoucher) {
          await this.markIdempotencyAsFailed(
            idempotencyRecord,
            IdempotencyProcessingStatusEnum.FAILED_PERMANENT,
            'Voucher not found for customer',
            'E_SPEND_VOUCHER_NOT_FOUND',
            trx,
          );
          throw new UnProcessableException('Voucher not found for customer', 'E_SPEND_VOUCHER_NOT_FOUND');
        }

        const resolvedVoucherMasterId = lockedVoucher.spendVoucherMasterId;

        if (lockedVoucher.status === CustomerSpendVoucherStatusEnum.CLAIMED) {
          const existingCode = await SpendVoucherCode.query()
            .if(lockedVoucher.spendVoucherCodeId, (query) => {
              query.where('id', lockedVoucher.spendVoucherCodeId as number);
            })
            .if(!lockedVoucher.spendVoucherCodeId, (query) => {
              query
                .where('assigned_customer_id', customerId)
                .where('spend_voucher_master_id', resolvedVoucherMasterId)
                .orderBy('assigned_at', 'desc');
            })
            .useTransaction(trx)
            .forUpdate()
            .first();

          if (!existingCode) {
            throw new InternalException(
              'Claimed voucher exists without assigned code',
              'E_SPEND_VOUCHER_ASSIGNMENT_INCONSISTENT',
            );
          }

          const replayResponse = this.buildClaimResponse({
            voucherMasterId: resolvedVoucherMasterId,
            customerSpendVoucherId: lockedVoucher.id,
            voucherCode: existingCode.voucherCode,
            assignedAt: existingCode.assignedAt ?? lockedVoucher.claimedAt ?? now,
            requestId: idempotencyKey,
            claimStatus: SpendVoucherClaimStatusEnum.ALREADY_CLAIMED,
            idempotentReplay: true,
          });

          await this.markIdempotencyAsSucceeded(idempotencyRecord, replayResponse, trx);
          return replayResponse;
        }

        if (
          lockedVoucher.status !== CustomerSpendVoucherStatusEnum.QUALIFIED ||
          (lockedVoucher.expiryDate && lockedVoucher.expiryDate.endOf('day') < now)
        ) {
          await this.markIdempotencyAsFailed(
            idempotencyRecord,
            IdempotencyProcessingStatusEnum.FAILED_PERMANENT,
            'Customer is not eligible to claim this voucher',
            'E_SPEND_VOUCHER_INELIGIBLE',
            trx,
          );
          throw new UnProcessableException(
            'Customer is not eligible to claim this voucher',
            'E_SPEND_VOUCHER_INELIGIBLE',
          );
        }

        // Campaign/eligibility checks are repeated inside transaction.
        const spendVoucherMaster = await SpendVoucherMaster.query()
          .where('id', resolvedVoucherMasterId)
          .where('is_active', true)
          .useTransaction(trx)
          .forUpdate()
          .first();

        if (!spendVoucherMaster) {
          await this.markIdempotencyAsFailed(
            idempotencyRecord,
            IdempotencyProcessingStatusEnum.FAILED_PERMANENT,
            'Campaign has expired or is inactive',
            'E_SPEND_VOUCHER_CAMPAIGN_EXPIRED',
            trx,
          );
          throw new UnProcessableException('Campaign has expired or is inactive', 'E_SPEND_VOUCHER_CAMPAIGN_EXPIRED');
        }

        const minValidDate = now.plus({ days: spendVoucherMaster.voucherValidityDays }).toISODate();

        const stockAvailable = await SpendVoucherCode.query()
          .where('spend_voucher_master_id', spendVoucherMaster.id)
          .where('status', SpendVoucherCodeStatusEnum.UNASSIGNED)
          .where('vendor_expiry_date', '>=', minValidDate)
          .useTransaction(trx)
          .first();

        if (!stockAvailable) {
          await this.markIdempotencyAsFailed(
            idempotencyRecord,
            IdempotencyProcessingStatusEnum.FAILED_RETRYABLE,
            'No stock available for this voucher campaign',
            'E_SPEND_VOUCHER_NO_STOCK',
            trx,
          );
          throw new UnProcessableException('No stock available for this voucher campaign', 'E_SPEND_VOUCHER_NO_STOCK');
        }

        // Race-safe code lock and assignment via FOR UPDATE SKIP LOCKED.
        const lockedCode = await SpendVoucherCode.query()
          .where('spend_voucher_master_id', spendVoucherMaster.id)
          .where('status', SpendVoucherCodeStatusEnum.UNASSIGNED)
          .where('vendor_expiry_date', '>=', minValidDate)
          .orderBy('id', 'asc')
          .useTransaction(trx)
          .forUpdate()
          .skipLocked()
          .first();

        if (!lockedCode) {
          await this.markIdempotencyAsFailed(
            idempotencyRecord,
            IdempotencyProcessingStatusEnum.FAILED_RETRYABLE,
            'No stock available for this voucher campaign',
            'E_SPEND_VOUCHER_NO_STOCK',
            trx,
          );

          throw new UnProcessableException('No stock available for this voucher campaign', 'E_SPEND_VOUCHER_NO_STOCK');
        }

        lockedCode.status = SpendVoucherCodeStatusEnum.ASSIGNED;
        lockedCode.assignedCustomerId = customerId;
        lockedCode.assignedAt = now;
        await lockedCode.useTransaction(trx).save();

        lockedVoucher.status = CustomerSpendVoucherStatusEnum.CLAIMED;
        lockedVoucher.claimedAt = now;
        lockedVoucher.spendVoucherCodeId = lockedCode.id;
        await lockedVoucher.useTransaction(trx).save();

        const successResponse = this.buildClaimResponse({
          voucherMasterId: resolvedVoucherMasterId,
          customerSpendVoucherId: lockedVoucher.id,
          voucherCode: lockedCode.voucherCode,
          assignedAt: now,
          requestId: idempotencyKey,
          claimStatus: SpendVoucherClaimStatusEnum.CLAIMED,
          idempotentReplay: false,
        });

        await this.markIdempotencyAsSucceeded(idempotencyRecord, successResponse, trx);
        return successResponse;
      });

      if (response.claimStatus === SpendVoucherClaimStatusEnum.CLAIMED && !response.idempotentReplay) {
        try {
          const master = await SpendVoucherMaster.find(response.voucherMasterId);
          const customerSpendVoucher = await CustomerSpendVoucher.find(customerSpendVoucherId);
          const eventPayload = {
            customerId,
            voucherId: response.voucherMasterId,
            voucherTitle: master?.voucherTitle,
            voucherType: master?.voucherType,
            voucherBenefit: master?.voucherBenefit,
            benefitCode: customerSpendVoucher?.benefitCode,
          };

          await CleverTapQueue.send({ ...eventPayload, step: CleverTapEventEnum.CT_SPEND_VOUCHER_CLAIMED });
          await MixPanelQueue.send({ ...eventPayload, step: MixPanelEventsEnum.MP_SPEND_VOUCHER_CLAIMED });

          if (master) {
            await this.sendInventoryAlertIfNeeded(master);
          }
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.SPEND_VOUCHER_CLAIM,
            status: 'error',
            responseTime: Utils.ms(startTime, process.hrtime.bigint()),
            payload: {
              customerId,
              customerSpendVoucherId,
              voucherMasterId: response.voucherMasterId,
              claimStatus: response.claimStatus,
              idempotentReplay: response.idempotentReplay,
              postCommitSideEffectFailed: true,
            },
            error: {
              message: Utils.getErrorDetails(error),
            },
          });
        }
      }

      MonitoringService.logMetric({
        code: MonitoringCode.SPEND_VOUCHER_CLAIM,
        status: 'success',
        responseTime: Utils.ms(startTime, process.hrtime.bigint()),
        payload: {
          customerId,
          customerSpendVoucherId,
          voucherMasterId: response.voucherMasterId,
          claimStatus: response.claimStatus,
          idempotentReplay: response.idempotentReplay,
        },
      });

      return response;
    } catch (error) {
      // Treat unique constraint collisions as expected concurrency outcomes.
      if (this.isUniqueConstraintViolation(error)) {
        const existingClaim = await CustomerSpendVoucher.query()
          .where('id', customerSpendVoucherId)
          .where('customer_id', customerId)
          .where('status', CustomerSpendVoucherStatusEnum.CLAIMED)
          .orderBy('id', 'desc')
          .first();

        const existingCode = existingClaim
          ? await SpendVoucherCode.query()
              .if(existingClaim.spendVoucherCodeId, (query) => {
                query.where('id', existingClaim.spendVoucherCodeId as number);
              })
              .if(!existingClaim.spendVoucherCodeId, (query) => {
                query
                  .where('assigned_customer_id', customerId)
                  .where('spend_voucher_master_id', existingClaim.spendVoucherMasterId)
                  .orderBy('assigned_at', 'desc');
              })
              .first()
          : null;

        if (existingClaim && existingCode) {
          const conflictRecoveredResponse = this.buildClaimResponse({
            voucherMasterId: existingClaim.spendVoucherMasterId,
            customerSpendVoucherId: existingClaim.id,
            voucherCode: existingCode.voucherCode,
            assignedAt: existingCode.assignedAt ?? existingClaim.claimedAt ?? DateTime.now(),
            requestId: idempotencyKey,
            claimStatus: SpendVoucherClaimStatusEnum.ALREADY_CLAIMED,
            idempotentReplay: true,
          });

          MonitoringService.logMetric({
            code: MonitoringCode.SPEND_VOUCHER_CLAIM,
            status: 'success',
            responseTime: Utils.ms(startTime, process.hrtime.bigint()),
            payload: {
              customerId,
              customerSpendVoucherId,
              voucherMasterId: conflictRecoveredResponse.voucherMasterId,
              claimStatus: conflictRecoveredResponse.claimStatus,
              idempotentReplay: conflictRecoveredResponse.idempotentReplay,
              conflictRecovered: true,
            },
          });

          return conflictRecoveredResponse;
        }
      }

      MonitoringService.logMetric({
        code: MonitoringCode.SPEND_VOUCHER_CLAIM,
        status: 'error',
        responseTime: Utils.ms(startTime, process.hrtime.bigint()),
        payload: {
          customerId,
          customerSpendVoucherId,
        },
        error: {
          message: Utils.getErrorDetails(error),
        },
      });

      if (error instanceof ConflictException || error instanceof UnProcessableException) {
        throw error;
      }
      throw new InternalException('Unable to process spend voucher claim', 'E_SPEND_VOUCHER_DB_ERROR');
    }
  }

  private async getOrCreateClaimIdempotencyRecord({
    customerId,
    customerSpendVoucherId,
    idempotencyKey,
    trx,
  }: {
    customerId: number;
    customerSpendVoucherId: number;
    idempotencyKey: string;
    trx: TransactionClientContract;
  }): Promise<ClaimIdempotencyRecordType> {
    let idempotencyRecord = await IdempotencyKey.query()
      .where('customer_id', customerId)
      .where('request_type', IdempotencyRequestTypeEnum.SPEND_VOUCHER_CLAIM)
      .where('idempotency_key', idempotencyKey)
      .useTransaction(trx)
      .forUpdate()
      .first();

    if (idempotencyRecord) {
      return {
        idempotencyRecord,
        isNewRecord: false,
      };
    }

    try {
      idempotencyRecord = await IdempotencyKey.create(
        {
          customerId,
          idempotencyKey,
          requestType: IdempotencyRequestTypeEnum.SPEND_VOUCHER_CLAIM,
          processingStatus: IdempotencyProcessingStatusEnum.IN_PROGRESS,
          referenceId: customerSpendVoucherId.toString(),
          responseStatusCode: HttpStatusCode.CONFLICT,
          responseData: {
            code: 'E_SPEND_VOUCHER_CLAIM_IN_PROGRESS',
            message: 'Claim is in progress',
          },
          expiresAt: DateTime.now().plus({ hours: 24 }),
        },
        { client: trx },
      );

      return {
        idempotencyRecord,
        isNewRecord: true,
      };
    } catch (error) {
      if (!this.isUniqueConstraintViolation(error)) {
        throw error;
      }
    }

    const existingIdempotencyRecord = await IdempotencyKey.query()
      .where('customer_id', customerId)
      .where('request_type', IdempotencyRequestTypeEnum.SPEND_VOUCHER_CLAIM)
      .where('idempotency_key', idempotencyKey)
      .useTransaction(trx)
      .forUpdate()
      .first();

    if (!existingIdempotencyRecord) {
      throw new InternalException('Unable to resolve idempotency record after conflict', 'E_SPEND_VOUCHER_DB_ERROR');
    }

    return {
      idempotencyRecord: existingIdempotencyRecord,
      isNewRecord: false,
    };
  }

  private async markIdempotencyAsSucceeded(
    idempotencyRecord: IdempotencyKey,
    response: SpendVoucherClaimResponseType,
    trx: TransactionClientContract,
  ): Promise<void> {
    idempotencyRecord.processingStatus = IdempotencyProcessingStatusEnum.SUCCEEDED;
    idempotencyRecord.responseStatusCode = HttpStatusCode.OK;
    idempotencyRecord.responseData = response;
    idempotencyRecord.expiresAt = DateTime.now().plus({ hours: 24 });
    await idempotencyRecord.useTransaction(trx).save();
  }

  private async markIdempotencyAsFailed(
    idempotencyRecord: IdempotencyKey,
    status: IdempotencyProcessingStatusEnum,
    message: string,
    code: string,
    trx: TransactionClientContract,
  ): Promise<void> {
    idempotencyRecord.processingStatus = status;
    idempotencyRecord.responseStatusCode = HttpStatusCode.UNPROCESSABLE_ENTITY;
    idempotencyRecord.responseData = { message, code };
    idempotencyRecord.expiresAt = DateTime.now().plus({ hours: 24 });
    await idempotencyRecord.useTransaction(trx).save();
  }

  private buildClaimResponse({
    voucherMasterId,
    customerSpendVoucherId,
    voucherCode,
    assignedAt,
    requestId,
    claimStatus,
    idempotentReplay,
  }: {
    voucherMasterId: string;
    customerSpendVoucherId: number;
    voucherCode: string;
    assignedAt: DateTime;
    requestId: string;
    claimStatus: SpendVoucherClaimStatusEnum;
    idempotentReplay: boolean;
  }): SpendVoucherClaimResponseType {
    return {
      claimStatus,
      voucherMasterId,
      customerSpendVoucherId,
      voucherCode,
      voucherCodeMasked: this.maskVoucherCode(voucherCode),
      assignedAt: assignedAt.toISO() || DateTime.now().toISO() || '',
      requestId,
      idempotentReplay,
    };
  }

  private maskVoucherCode(voucherCode: string): string {
    if (voucherCode.length <= 4) {
      return '*'.repeat(voucherCode.length);
    }

    const firstPart = voucherCode.slice(0, 2);
    const lastPart = voucherCode.slice(-2);
    return `${firstPart}${'*'.repeat(voucherCode.length - 4)}${lastPart}`;
  }

  private async sendInventoryAlertIfNeeded(spendVoucherMaster: SpendVoucherMaster): Promise<void> {
    const threshold = spendVoucherMaster.inventoryAlertThreshold ?? 500;

    const [{ count: remainingCount }] = await SpendVoucherCode.query()
      .where('spend_voucher_master_id', spendVoucherMaster.id)
      .where('status', SpendVoucherCodeStatusEnum.UNASSIGNED)
      .pojo<CountType>()
      .count('*');

    if (remainingCount > threshold) {
      return;
    }

    const now = DateTime.now();
    const oneHourAgo = now.minus({ hours: 1 });

    const affectedRows = await SpendVoucherMaster.query()
      .where('id', spendVoucherMaster.id)
      .where((query) => {
        query.whereNull('last_inventory_alert_at').orWhere('last_inventory_alert_at', '<', oneHourAgo.toISO());
      })
      .update({ last_inventory_alert_at: now.toISO() });

    if (affectedRows.length === 0) {
      return;
    }

    await EmailQueue.sendInstant({
      template: EmailTemplateEnum.SPEND_VOUCHER_INVENTORY_ALERT,
      email: ['kartik.shanker@credilio.in', 'aman.mittal@credilio.in', 'sampreet.gupta@novio.in'],
      params: {
        subject: `Alert – Spend Voucher Threshold Reached`,
        voucherId: spendVoucherMaster.id,
        voucherName: spendVoucherMaster.voucherTitle,
        remainingCount,
      },
    });
  }
}
export default new SpendVoucherService();
