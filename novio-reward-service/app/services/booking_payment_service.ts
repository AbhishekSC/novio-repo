/* eslint-disable @typescript-eslint/no-explicit-any */
import db from '@adonisjs/lucid/services/db';
import { type TransactionClientContract } from '@adonisjs/lucid/types/database';
import BookingTransaction, { type BookingTransactionMetaType } from '#models/booking_transaction';
import {
  BookingTransactionStatusEnum,
  BookingStatusEnum,
  CoinsEarnedStatusEnum,
  BookingTimelineEventTypeEnum,
  BookingTimelineEventSourceEnum,
  CampaignCoinScenarioEnum,
  CampaignUserTypeEnum,
  OnArrivalPaymentStatusEnum,
  PaymentGatewayEnum,
} from '#contracts/enums/on_arrival';
import {
  CAMPAIGN_CONSTANTS,
  COINS_CONVERSION_RATE_PER_INR,
  MIN_COINS_THRESHOLD,
} from '#contracts/constants/on_arrival';
import { RewardsTransactionPurposeEnum } from '#contracts/enums/rewards';
import RewardsTransaction from '#models/rewards_transaction';
import UnProcessableException from '#exceptions/un_processable_exception';
import { bookingTransactionCreateValidator } from '#validators/models/booking_transaction_create_validator';
import RewardsBurnTransactionService from '#services/rewards_burn_transaction_service';
import RewardsReadService from '#services/rewards_read_service';
import NovioApiClient from '#services/novio_api_client';
import OnArrivalHelperService from '#services/on_arrival_helper_service';
import BookingTimelineService from '#services/booking_timeline_service';

export type InitiatePaymentRequestType = {
  customerId: number;
  amountInCash: number;
  amountInCoins: number;
  coinsRedeemed: number;
  totalAmount: number;
  orderId: string;
  timeoutInSeconds: number;
  userId: string;
  transactionId: string;
  dateOfTravel: string;
  metaInfo?: Record<string, any>;
};

export type InitiatePaymentResponseType = {
  paymentId: number;
  orderId: string;
  transactionId: string;
  paymentGatewayMetaInfo: Record<string, unknown>;
  amountInCash: number;
  amountInCoins: number;
  coinsRedeemed: number;
  totalAmount: number;
  createdAt: string;
};

// Faithful port of customer-api's app/Services/OnArrival/BookingsPaymentService.ts
// (initiatePayment() and its direct dependencies only, this pass — getPaymentStatus,
// getTransactionStatus, calculateEarnedCampaigns, getPaymentTransactionDetails are
// still owned by customer-api pending further porting). Payment-gateway initiation
// still bridges back to customer-api (NovioApiClient.initiatePaymentGatewayTransaction)
// since Airpay/PayU integration stays there; coin-hold is now local (reward-service
// already owns the ledger) instead of the old RewardServiceBurnClient HTTP round-trip.
class BookingPaymentService {
  public async initiatePayment(request: InitiatePaymentRequestType): Promise<InitiatePaymentResponseType> {
    const trx = await db.transaction();
    let rewardsTransactionId: number | undefined;

    try {
      request.amountInCash = Math.floor(request.amountInCash);
      request.totalAmount = Math.floor(request.totalAmount);

      if (request.totalAmount !== request.amountInCash + request.amountInCoins) {
        throw new UnProcessableException('Total amount must equal sum of cash and coins amount');
      }

      if (request.coinsRedeemed > 0) {
        const expectedAmountInCoins = Math.round(request.coinsRedeemed * COINS_CONVERSION_RATE_PER_INR * 100) / 100;
        const actualAmountInCoins = Math.round(request.amountInCoins * 100) / 100;

        if (Math.abs(expectedAmountInCoins - actualAmountInCoins) > 0.01) {
          throw new UnProcessableException(
            `Invalid coin conversion: ${request.coinsRedeemed} coins should equal ₹${expectedAmountInCoins}, but received ₹${actualAmountInCoins}`,
          );
        }
      }

      const existingBooking = await BookingTransaction.query({ client: trx })
        .where('onArrivalTransactionId', request.transactionId)
        .where('customerId', request.customerId)
        .forUpdate()
        .first();

      if (existingBooking) {
        throw new UnProcessableException(
          `Booking already exists for transactionId: ${request.transactionId}. Existing paymentId: ${existingBooking.id}`,
        );
      }

      if (request.coinsRedeemed > 0) {
        await this.validateCoinsRedemption(request.customerId, request.coinsRedeemed);
      }

      const campaignValidationRemarks = await this.validateSelectedCampaigns(request);

      const bookingTransaction = await this.createBookingTransaction(request, trx, campaignValidationRemarks);

      await BookingTimelineService.recordEvent({
        bookingTransactionId: bookingTransaction.id,
        customerId: bookingTransaction.customerId,
        eventType: BookingTimelineEventTypeEnum.TRANSACTION_INITIATED,
        status: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        meta: {
          eventSource: BookingTimelineEventSourceEnum.PAYMENT_CALLBACK,
          eventData: {
            orderId: request.orderId,
            totalAmount: request.totalAmount,
            amountInCash: request.amountInCash,
            amountInCoins: request.amountInCoins,
            coinsRedeemed: request.coinsRedeemed,
          },
          processedBy: 'SYSTEM',
        },
        trx,
      });

      rewardsTransactionId = await this.holdCoinsForBooking(
        request.customerId,
        request.coinsRedeemed,
        bookingTransaction.id,
      );

      const paymentResponse = await this.initiatePaymentTransaction(
        request.customerId,
        request.amountInCash,
        bookingTransaction.id,
        rewardsTransactionId,
      );

      bookingTransaction.transactionId = paymentResponse.transactionId;
      bookingTransaction.rewardsTransactionId = rewardsTransactionId;
      bookingTransaction.meta = {
        ...bookingTransaction.getMeta(),
        transactionId: paymentResponse.transactionId,
      } as BookingTransactionMetaType;
      bookingTransaction.useTransaction(trx);
      await bookingTransaction.save();

      await trx.commit();

      return {
        paymentId: bookingTransaction.id,
        orderId: bookingTransaction.onArrivalOrderId as string,
        transactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
        amountInCash: bookingTransaction.finalAmount,
        amountInCoins: bookingTransaction.coinsRedeemedValue,
        coinsRedeemed: bookingTransaction.coinsRedeemed,
        totalAmount: bookingTransaction.baseAmount,
        paymentGatewayMetaInfo: paymentResponse.paymentGatewayMetaInfo,
        createdAt: paymentResponse.createdAt,
      };
    } catch (error) {
      await trx.rollback();
      if (rewardsTransactionId) {
        await RewardsBurnTransactionService.cancelRewardTransaction(rewardsTransactionId).catch(() => undefined);
      }
      throw error;
    }
  }

  private async validateCoinsRedemption(customerId: number, coinsToRedeem: number): Promise<void> {
    const customerBalance = await RewardsReadService.getCustomerRewardsBalance(customerId);
    const availableCoins = customerBalance.coins + customerBalance.promoCoins;

    if (coinsToRedeem > availableCoins) {
      throw new UnProcessableException(`Insufficient coins. Available: ${availableCoins}, Requested: ${coinsToRedeem}`);
    }
  }

  public async validateSelectedCampaigns(request: InitiatePaymentRequestType): Promise<string[]> {
    const selectedCampaigns = request.metaInfo?.selectedCampaigns;
    if (!selectedCampaigns) {
      return [];
    }

    const validationRemarks: string[] = [];

    const [balance, count] = await Promise.all([
      RewardsReadService.getCustomerRewardsBalance(request.customerId),
      BookingTransaction.countCompletedBookings(request.customerId),
    ]);

    const { effectiveTotalCoins } = await OnArrivalHelperService.getEffectiveOnArrivalCoins(
      request.customerId,
      balance,
    );
    const coinKey: CampaignCoinScenarioEnum =
      effectiveTotalCoins >= MIN_COINS_THRESHOLD ? CampaignCoinScenarioEnum.COINS : CampaignCoinScenarioEnum.NO_COINS;
    const userKey: CampaignUserTypeEnum =
      count === 0 ? CampaignUserTypeEnum.FIRST_TIME : CampaignUserTypeEnum.RETURNING;

    const config = (CAMPAIGN_CONSTANTS as any)[coinKey][userKey];

    if (selectedCampaigns.burnCampaign) {
      const { coinsRedeemed, coinsValue } = selectedCampaigns.burnCampaign;

      if (coinKey === CampaignCoinScenarioEnum.NO_COINS) {
        validationRemarks.push(
          'Burn campaign not allowed: User does not have sufficient coins (minimum 5 coins required)',
        );
      }

      if (!config.burn || !('type' in config.burn)) {
        validationRemarks.push('Burn campaign not available for this user type');
      }

      if (coinsRedeemed !== undefined && coinsRedeemed !== request.coinsRedeemed) {
        validationRemarks.push(
          `Burn campaign coinsRedeemed (${coinsRedeemed}) does not match request coinsRedeemed (${request.coinsRedeemed})`,
        );
      }

      if (coinsValue !== undefined && Math.abs(coinsValue - request.amountInCoins) > 0.01) {
        validationRemarks.push(
          `Burn campaign coinsValue (${coinsValue}) does not match request amountInCoins (${request.amountInCoins})`,
        );
      }

      if (coinsValue !== undefined && request.totalAmount > 0 && 'maxBurnPercentage' in config.burn) {
        const burnPercentage = (coinsValue / request.totalAmount) * 100;
        if (burnPercentage > config.burn.maxBurnPercentage) {
          validationRemarks.push(
            `Burn amount exceeds maximum allowed (${config.burn.maxBurnPercentage}% of booking amount)`,
          );
        }
      }
    }

    if (selectedCampaigns.earnCampaign) {
      const { percentagePerBooking } = selectedCampaigns.earnCampaign;

      if (percentagePerBooking !== undefined && (percentagePerBooking < 0 || percentagePerBooking > 100)) {
        validationRemarks.push(
          `Earn campaign percentagePerBooking (${percentagePerBooking}) must be between 0 and 100`,
        );
      }

      const expectedPercentage = config.earn.percentage / 5;
      if (percentagePerBooking !== undefined && percentagePerBooking !== expectedPercentage) {
        validationRemarks.push(
          `Earn campaign percentagePerBooking (${percentagePerBooking}) does not match expected (${expectedPercentage})`,
        );
      }
    }

    if (selectedCampaigns.discountCampaign) {
      const { discountedAmount, percentagePerBooking, type } = selectedCampaigns.discountCampaign;

      if (discountedAmount !== undefined && discountedAmount > request.totalAmount) {
        validationRemarks.push(
          `Discount campaign discountedAmount (${discountedAmount}) cannot exceed totalAmount (${request.totalAmount})`,
        );
      }

      const availableDiscounts = Object.values(config.discounts) as any[];
      if (availableDiscounts.length === 0) {
        validationRemarks.push('No discount campaigns available for this user type');
      }

      if (type !== undefined || percentagePerBooking !== undefined) {
        const matchingDiscount = availableDiscounts.find((d) => {
          const typeMatch = type === undefined || d.type === type;
          const percentageMatch = percentagePerBooking === undefined || d.percentage === percentagePerBooking;
          return typeMatch && percentageMatch;
        });

        if (!matchingDiscount) {
          validationRemarks.push(
            `Discount campaign type (${type}) or percentage (${percentagePerBooking}) does not match available discounts`,
          );
        }
      }
    }

    return validationRemarks;
  }

  private async createBookingTransaction(
    request: InitiatePaymentRequestType,
    trx: TransactionClientContract,
    campaignValidationRemarks?: string[],
  ): Promise<BookingTransaction> {
    const utr = `CRED${Date.now()}${request.orderId.slice(-6)}`;

    const orderAmount = request.metaInfo?.orderAmount;
    const selectedCampaigns = request.metaInfo?.selectedCampaigns;

    const convenienceFee = orderAmount?.convenienceFee ?? 0;
    const baseFare = orderAmount?.baseAmount ?? 0;
    const taxAmount = orderAmount?.totalTaxAndFee ?? 0;
    const normalizedDateOfTravel = request.dateOfTravel;

    const discountAmount = selectedCampaigns?.discountCampaign?.discountedAmount ?? 0;
    const coinsEarned = selectedCampaigns?.earnCampaign?.earnedCoins ?? 0;

    const validatedData = await bookingTransactionCreateValidator.validate({
      customerId: request.customerId,
      onArrivalOrderId: request.orderId,
      onArrivalTransactionId: request.transactionId,
      utr,
      dateOfTravel: normalizedDateOfTravel,
      baseAmount: request.totalAmount,
      convenienceFee,
      discountAmount,
      baseFare,
      taxAmount,
      coinsRedeemed: request.coinsRedeemed,
      amountRefunded: 0,
      coinsRedeemedValue: request.amountInCoins,
      finalAmount: request.amountInCash,
      transactionStatus: BookingTransactionStatusEnum.INITIATED,
      bookingStatus: BookingStatusEnum.PENDING,
      coinsEarnedStatus: CoinsEarnedStatusEnum.PENDING,
      coinsEarned,
      flightDetails: {},
      meta: {
        onArrivalOrderId: request.orderId,
        onArrivalTransactionId: request.transactionId,
        dateOfTravel: normalizedDateOfTravel,
        timeoutInSeconds: request.timeoutInSeconds,
        paymentGatewayMetaInfo: request.metaInfo,
        selectedCampaigns,
        orderAmount,
        utr,
        ...(campaignValidationRemarks ? { campaignValidationRemarks } : {}),
      },
    });

    return BookingTransaction.create(validatedData as any, { client: trx });
  }

  private async holdCoinsForBooking(
    customerId: number,
    coinsToRedeem: number,
    bookingTransactionId: number,
  ): Promise<number> {
    if (coinsToRedeem > 0) {
      const customerBalance = await RewardsReadService.getCustomerRewardsBalance(customerId);
      const availableCoins = customerBalance.coins + customerBalance.promoCoins;

      if (coinsToRedeem > availableCoins) {
        throw new UnProcessableException(
          `Insufficient coins. Available: ${availableCoins}, Requested: ${coinsToRedeem}`,
        );
      }
    }

    const result = await RewardsBurnTransactionService.initiateRewardPurchaseTransaction({
      customerId,
      coins: coinsToRedeem,
      orderId: `onarrival-booking-${bookingTransactionId}`,
      purpose: RewardsTransactionPurposeEnum.FLIGHT_BOOKING,
    });

    await RewardsTransaction.query().where('id', result.rewardsTransactionId).update({ bookingTransactionId });

    return result.rewardsTransactionId;
  }

  public async getTransactionStatus(transactionId: number): Promise<{
    bookingTransactionId: number;
    bookingReference: string | null;
    transactionStatus: BookingTransactionStatusEnum;
    bookingStatus: BookingStatusEnum;
    onArrivalOrderId: string | null;
    utr: string | null;
    rrn: string | null;
    refundDetails: Array<Record<string, any>>;
  }> {
    const bookingTransaction = await BookingTransaction.query()
      .where('transactionId', transactionId)
      .preload('paymentTransaction')
      .first();

    if (!bookingTransaction) {
      throw new UnProcessableException(`Booking transaction not found for payment transaction ID: ${transactionId}`);
    }

    return {
      bookingTransactionId: bookingTransaction.id,
      bookingReference: bookingTransaction.bookingReference ?? null,
      transactionStatus: bookingTransaction.transactionStatus,
      bookingStatus: bookingTransaction.bookingStatus,
      onArrivalOrderId: bookingTransaction.onArrivalOrderId,
      utr: bookingTransaction.getResolvedUtr() || null,
      rrn: bookingTransaction.getPaymentGatewayRRN() || null,
      refundDetails: bookingTransaction.getRefundDetails(),
    };
  }

  public async calculateEarnedCampaigns(
    customerId: number,
    bookingTransactionId: number,
  ): Promise<Array<Record<string, any>>> {
    const [bookingCountResult, customerBalance] = await Promise.all([
      BookingTransaction.query()
        .where('customerId', customerId)
        .where('id', '<', bookingTransactionId)
        .whereNotIn('transactionStatus', [BookingTransactionStatusEnum.INITIATED, BookingTransactionStatusEnum.FAILED])
        .whereNot('paymentCancellationType', 'PAYMENT_TIMEOUT')
        .count('* as total'),
      RewardsReadService.getCustomerRewardsBalance(customerId),
    ]);

    const count = Number((bookingCountResult[0] as any).$extras.total || 0);
    const isFirstTimeUser = count === 0;

    const { effectiveTotalCoins } = await OnArrivalHelperService.getEffectiveOnArrivalCoins(
      customerId,
      customerBalance,
    );

    const coinKey: CampaignCoinScenarioEnum =
      effectiveTotalCoins >= MIN_COINS_THRESHOLD ? CampaignCoinScenarioEnum.COINS : CampaignCoinScenarioEnum.NO_COINS;
    const userKey: CampaignUserTypeEnum = isFirstTimeUser
      ? CampaignUserTypeEnum.FIRST_TIME
      : CampaignUserTypeEnum.RETURNING;

    const config = (CAMPAIGN_CONSTANTS as any)[coinKey][userKey];

    return [
      {
        type: config.earn.type,
        offerType: config.earn.offerType,
        campaignName: config.campaignName,
        displayMessage: config.earn.displayMessage,
        percentagePerBooking: config.earn.percentage,
        isVisible: true,
        order: 1,
      },
    ];
  }

  public resolveAirpayFailureReason(paymentTransaction: { meta?: Record<string, any> | null }): string | undefined {
    const callbackResponse = paymentTransaction.meta?.transactionCallbackResponse;
    const statusUpdateResponse = paymentTransaction.meta?.transactionStatusUpdateResponse as
      | Record<string, unknown>
      | undefined;

    const reason =
      callbackResponse?.TRANSACTIONREASON ||
      callbackResponse?.REASON ||
      callbackResponse?.MESSAGE ||
      (typeof statusUpdateResponse?.TRANSACTIONREASON === 'string' ? statusUpdateResponse.TRANSACTIONREASON : '') ||
      (typeof statusUpdateResponse?.REASON === 'string' ? statusUpdateResponse.REASON : '') ||
      (typeof statusUpdateResponse?.MESSAGE === 'string' ? statusUpdateResponse.MESSAGE : '') ||
      undefined;

    return reason?.trim() || undefined;
  }

  public resolvePaymentFailureReason(paymentTransaction: {
    meta?: Record<string, any> | null;
    paymentGateway?: string | null;
    orderId?: string | null;
  }): string | undefined {
    if (paymentTransaction.paymentGateway === PaymentGatewayEnum.PAYU) {
      const payuCallbackResponse = paymentTransaction.meta?.payuCallbackResponse;
      const verifyPaymentResponse =
        paymentTransaction.meta?.payuVerifyPaymentResponse?.transactionDetails?.[paymentTransaction.orderId ?? ''];
      const reason =
        verifyPaymentResponse?.errorMessage ||
        verifyPaymentResponse?.field9 ||
        payuCallbackResponse?.error_Message ||
        payuCallbackResponse?.field9 ||
        payuCallbackResponse?.unmappedstatus;
      return (reason as string)?.trim() || '';
    }

    return this.resolveAirpayFailureReason(paymentTransaction);
  }

  public async getPaymentStatus(paymentId: number): Promise<Record<string, any>> {
    const bookingTransaction = await BookingTransaction.query()
      .where('id', paymentId)
      .preload('paymentTransaction')
      .first();

    if (!bookingTransaction) {
      throw new UnProcessableException(`Booking transaction not found for ID: ${paymentId}`);
    }

    const meta = bookingTransaction.getMeta();
    const utr = bookingTransaction.getResolvedUtr();

    const statusMap: Partial<Record<BookingTransactionStatusEnum, OnArrivalPaymentStatusEnum>> = {
      [BookingTransactionStatusEnum.INITIATED]: OnArrivalPaymentStatusEnum.PAYMENT_INITIATED,
      [BookingTransactionStatusEnum.PAYMENT_SUCCESS]: OnArrivalPaymentStatusEnum.PAYMENT_SUCCESSFUL,
      [BookingTransactionStatusEnum.SUCCESS]: OnArrivalPaymentStatusEnum.PAYMENT_SUCCESSFUL,
      [BookingTransactionStatusEnum.FAILED]: OnArrivalPaymentStatusEnum.PAYMENT_FAILED,
      [BookingTransactionStatusEnum.CANCELLED]: OnArrivalPaymentStatusEnum.PAYMENT_FAILED,
      [BookingTransactionStatusEnum.REFUND_INITIATED]: OnArrivalPaymentStatusEnum.REFUND_INITIATED,
      [BookingTransactionStatusEnum.REFUNDED]: OnArrivalPaymentStatusEnum.REFUND_SUCCESS,
    };

    const paymentMode = bookingTransaction.getResolvedPaymentMode();

    const paymentGateway = bookingTransaction.paymentTransaction?.paymentGateway ?? null;
    let gatewayResponseCode: string | undefined;
    if (paymentGateway === PaymentGatewayEnum.PAYU) {
      gatewayResponseCode = bookingTransaction.paymentTransaction?.meta?.payuCallbackResponse?.status;
    } else if (paymentGateway === PaymentGatewayEnum.AIRPAY) {
      gatewayResponseCode = bookingTransaction.paymentTransaction?.meta?.transactionCallbackResponse
        ?.TRANSACTIONSTATUS as string | undefined;
    }

    const rrn = bookingTransaction.getPaymentGatewayRRN() || undefined;

    const isFailedStatus = [BookingTransactionStatusEnum.FAILED, BookingTransactionStatusEnum.CANCELLED].includes(
      bookingTransaction.transactionStatus,
    );
    const failureReason: string | undefined = isFailedStatus
      ? ((bookingTransaction.paymentTransaction
          ? this.resolvePaymentFailureReason(bookingTransaction.paymentTransaction)
          : undefined) ??
        meta.failureReason ??
        undefined)
      : undefined;

    const payedAt = meta.paymentSuccessAt ?? bookingTransaction.updatedAt.toISO() ?? undefined;

    let earnedCampaigns = meta.earnedCampaigns || meta.appliedCampaigns;
    if (!earnedCampaigns) {
      earnedCampaigns = await this.calculateEarnedCampaigns(bookingTransaction.customerId, bookingTransaction.id);
    }

    // Live device lookup via bridge, same fallback order as the original:
    // customer's current registered device first, meta-stored value second.
    const customerDevice = await NovioApiClient.getCustomerDevice(bookingTransaction.customerId);
    const deviceId = customerDevice.deviceId || meta.deviceId || undefined;
    const ipAddress = customerDevice.ipAddress || meta.ipAddress || undefined;
    const userAgent = meta.userAgent || undefined;

    const rewards = await this.buildRewardsResponse(bookingTransaction);

    // Live lookup via bridge — restores the original's exact
    // bookingTransaction.customer.code behavior.
    const userId = (await NovioApiClient.getCustomerCode(bookingTransaction.customerId)) ?? '';

    return {
      paymentId: bookingTransaction.id.toString(),
      amountInCash: bookingTransaction.finalAmount,
      amountInCoins: bookingTransaction.coinsRedeemedValue,
      totalAmount: bookingTransaction.baseAmount,
      coinRedeemed: bookingTransaction.coinsRedeemed,
      status: statusMap[bookingTransaction.transactionStatus] || 'UNKNOWN',
      paymentGateway,
      paymentMode,
      userId,
      currency: 'INR',
      payedAt,
      createdAt: bookingTransaction.createdAt.toISO() ?? '',
      gatewayResponseCode,
      utr,
      rrn,
      failureReason,
      earnedCampaigns,
      rewards,
      metadata: {
        deviceId,
        ipAddress,
        userAgent,
        transactionStatus: bookingTransaction.transactionStatus,
        bookingStatus: bookingTransaction.bookingStatus,
        onArrivalOrderId: bookingTransaction.onArrivalOrderId,
        onArrivalTransactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
      },
    };
  }

  private async buildRewardsResponse(bookingTransaction: BookingTransaction): Promise<Record<string, any> | undefined> {
    if (bookingTransaction.coinsEarned <= 0 && bookingTransaction.coinsEarnedStatus === CoinsEarnedStatusEnum.PENDING) {
      if (
        ![BookingTransactionStatusEnum.PAYMENT_SUCCESS, BookingTransactionStatusEnum.SUCCESS].includes(
          bookingTransaction.transactionStatus,
        )
      ) {
        return undefined;
      }
    }

    const statusMap: Record<CoinsEarnedStatusEnum, string> = {
      [CoinsEarnedStatusEnum.PENDING]: 'PENDING',
      [CoinsEarnedStatusEnum.AWAITING_REWARD_SERVICE_ACK]: 'PENDING',
      [CoinsEarnedStatusEnum.CREDITED]: 'PROCESSED',
      [CoinsEarnedStatusEnum.INELIGIBLE]: 'INELIGIBLE',
    };

    const rewardsStatus = statusMap[bookingTransaction.coinsEarnedStatus] || 'PENDING';
    const coinsEarned = bookingTransaction.coinsEarned || 0;
    const valueInInr = Math.floor(coinsEarned * COINS_CONVERSION_RATE_PER_INR);

    const displayMessages: string[] = [];
    if (coinsEarned > 0) {
      displayMessages.push(`${coinsEarned} coins earned worth ₹${valueInInr.toLocaleString('en-IN')} on this trip`);
    }

    const meta = bookingTransaction.getMeta();
    const earnCampaign = meta.earnedCampaigns?.[0] || meta.appliedCampaigns?.[0];
    const programId = earnCampaign?.offerType || '';
    const reason = earnCampaign?.displayMessage || '';

    const items = [
      {
        type: 'COINS',
        id: 'FLIGHT_BOOKING_COINS_BACK',
        status: rewardsStatus,
        quantity: coinsEarned,
        valueInInr,
        programId,
        expiryDate: undefined,
        displayMessage:
          coinsEarned > 0
            ? `${coinsEarned} coins earned worth ₹${valueInInr.toLocaleString('en-IN')} on this trip`
            : undefined,
        reason,
      },
    ];

    const processedAt =
      bookingTransaction.coinsEarnedStatus === CoinsEarnedStatusEnum.CREDITED && bookingTransaction.coinsCreditedAt
        ? bookingTransaction.coinsCreditedAt.toISO() || undefined
        : undefined;

    return {
      earned: {
        items,
        status: rewardsStatus,
        amount: valueInInr,
        displayMessage: displayMessages,
        processedAt,
      },
    };
  }

  private async initiatePaymentTransaction(
    customerId: number,
    amountInCash: number,
    bookingTransactionId: number,
    rewardsTransactionId: number,
  ): Promise<{
    transactionId: number;
    paymentGatewayMetaInfo: Record<string, unknown>;
    createdAt: string;
  }> {
    if (amountInCash === 0) {
      return {
        transactionId: 0,
        paymentGatewayMetaInfo: { bookingTransactionId },
        createdAt: new Date().toISOString(),
      };
    }

    const result = await NovioApiClient.initiatePaymentGatewayTransaction({
      customerId,
      bookingTransaction: { id: bookingTransactionId, amount: amountInCash },
      rewardsTransactionId,
    });

    return {
      transactionId: result.transactionId,
      paymentGatewayMetaInfo: {
        gatewayOrderId: result.orderId,
        gatewayTransactionId: result.transactionId,
      },
      createdAt: new Date().toISOString(),
    };
  }
}

export default new BookingPaymentService();
