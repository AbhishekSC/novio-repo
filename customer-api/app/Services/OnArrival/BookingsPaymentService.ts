// Database/BookingStatusEnum/BookingTransactionMetaType/CoinsEarnedStatusEnum/
// RewardsTransactionPurposeEnum/validator/BookingTransactionCreateValidator/
// DateTime/BookingTimelineService/COINS_CONVERSION_RATE_PER_INR/
// RewardServiceBurnClient (default import) no longer used — only the now-retired
// initiatePayment() and its private helpers needed them. BookingTransaction
// (default)/BookingTransactionStatusEnum/PaymentCancellationTypeEnum no longer
// used either — calculateEarnedCampaigns now bridges to reward-service instead
// of querying the model directly.
import Customer from 'App/Models/Customer';
import { EarnedCampaignMetaType } from 'App/Models/BookingTransaction';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentGateway from 'App/Services/PaymentGateway';
import RewardsService from 'App/Services/RewardsService';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { AirpayChmodEnum, AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { CAMPAIGN_CONSTANTS, MIN_COINS_THRESHOLD } from 'Contracts/constants/OnArrival';
import { CampaignCoinScenarioEnum, CampaignUserTypeEnum, PaymentGatewayEnum } from 'Contracts/enums/OnArrival';
import { PaymentInitMetaInfoType } from 'Contracts/types/OnArrival';
import RewardServiceReadClient from '../RewardServiceReadClient';
import CustomerService from '../CustomerService';
import Utils from 'App/Utils/Utils';
import OnArrivalHelperService from './OnArrivalHelperService';
import { EnforcePaymentListItemType } from '../../../contracts/types/PayU';
import AirpayService from '../PaymentGateway/AirpayService';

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
  metaInfo?: PaymentInitMetaInfoType;
};

export type InitiatePaymentResponseType = {
  paymentId: number; // bookingTransactionId (OnArrival's payment identifier)
  orderId: string;
  transactionId: string;
  paymentGatewayMetaInfo: PaymentGatewayMetaInfoType;
  amountInCash: number;
  amountInCoins: number;
  coinsRedeemed: number;
  totalAmount: number;
  createdAt: string;
};

export type PaymentGatewayMetaInfoType = {
  gatewayOrderId: string;
  gatewayTransactionId: number;
};

class BookingsPaymentService {
  // initiatePayment retired — reward-service's payment/init orchestration
  // (onarrival_service.ts there) replaces this entirely, including its own
  // BookingTransaction.create(). Found still callable long after that
  // replacement was built, tested, and live — see
  // OnArrivalController.ts/OnArrivalService.ts's matching comments for the
  // full story.
  //   public async initiatePayment(request: InitiatePaymentRequestType): Promise<InitiatePaymentResponseType> {
  //     const trx = await Database.transaction();
  //     // Set once holdCoinsForBooking succeeds — if anything after that point
  //     // fails, the catch below must release this hold, or it's orphaned on
  //     // reward-service's side (coins held for a booking that never completes).
  //     let rewardsTransactionId: number | undefined;
  // 
  //     try {
  //       const customer = await Customer.query().where('id', request.customerId).useTransaction(trx).first();
  //       if (!customer) {
  //         throw new UnProcessableException('Customer not found');
  //       }
  // 
  //       // Round amounts to nearest integer for consistency
  //       request.amountInCash = Math.floor(request.amountInCash);
  //       request.totalAmount = Math.floor(request.totalAmount);
  // 
  //       if (request.totalAmount !== request.amountInCash + request.amountInCoins) {
  //         throw new UnProcessableException('Total amount must equal sum of cash and coins amount');
  //       }
  // 
  //       // Validate coin conversion ratio (amountInCoins = coinsRedeemed * COINS_CONVERSION_RATE_PER_INR)
  //       if (request.coinsRedeemed > 0) {
  //         const expectedAmountInCoins = Math.round(request.coinsRedeemed * COINS_CONVERSION_RATE_PER_INR * 100) / 100; // Round to 2 decimals
  //         const actualAmountInCoins = Math.round(request.amountInCoins * 100) / 100;
  // 
  //         if (Math.abs(expectedAmountInCoins - actualAmountInCoins) > 0.01) {
  //           // Allow 0.01 tolerance for rounding
  //           throw new UnProcessableException(
  //             `Invalid coin conversion: ${request.coinsRedeemed} coins should equal ₹${expectedAmountInCoins}, but received ₹${actualAmountInCoins}`,
  //           );
  //         }
  //       }
  // 
  //       // Check for duplicate transactionId to prevent duplicate booking transactions
  //       const existingBooking = await BookingTransaction.query()
  //         .where('onArrivalTransactionId', request.transactionId)
  //         .where('customerId', request.customerId)
  //         .useTransaction(trx)
  //         .first();
  // 
  //       if (existingBooking) {
  //         throw new UnProcessableException(
  //           `Booking already exists for transactionId: ${request.transactionId}. Existing paymentId: ${existingBooking.id}`,
  //         );
  //       }
  // 
  //       if (request.coinsRedeemed > 0) {
  //         await this.validateCoinsRedemption(request.customerId, request.coinsRedeemed);
  //       }
  // 
  //       const campaignValidationRemarks = await this.validateSelectedCampaigns(request);
  // 
  //       const bookingTransaction = await this.createBookingTransaction(request, trx, campaignValidationRemarks);
  // 
  //       // Record timeline event for transaction initiation
  //       await BookingTimelineService.recordEvent({
  //         bookingTransactionId: bookingTransaction.id,
  //         customerId: bookingTransaction.customerId,
  //         eventType: BookingTimelineEventTypeEnum.TRANSACTION_INITIATED,
  //         status: bookingTransaction.transactionStatus,
  //         bookingStatus: bookingTransaction.bookingStatus,
  //         meta: {
  //           eventSource: BookingTimelineEventSourceEnum.PAYMENT_CALLBACK,
  //           eventData: {
  //             orderId: request.orderId,
  //             totalAmount: request.totalAmount,
  //             amountInCash: request.amountInCash,
  //             amountInCoins: request.amountInCoins,
  //             coinsRedeemed: request.coinsRedeemed,
  //           },
  //           processedBy: 'SYSTEM',
  //         },
  //         trx,
  //       });
  // 
  //       rewardsTransactionId = await this.holdCoinsForBooking(
  //         request.customerId,
  //         request.coinsRedeemed,
  //         bookingTransaction.id,
  //       );
  // 
  //       const paymentResponse = await this.initiatePaymentTransaction(
  //         customer,
  //         request.amountInCash,
  //         request.orderId,
  //         bookingTransaction.id,
  //       );
  // 
  //       await this.updateBookingTransactionWithAirpay(
  //         bookingTransaction,
  //         paymentResponse.transactionId,
  //         rewardsTransactionId,
  //         trx,
  //       );
  // 
  //       await trx.commit();
  // 
  //       return {
  //         paymentId: bookingTransaction.id, // OnArrival uses bookingTransactionId as paymentId
  //         orderId: bookingTransaction.onArrivalOrderId,
  //         transactionId: bookingTransaction.getResolvedOnArrivalTransactionId(),
  //         amountInCash: bookingTransaction.finalAmount,
  //         amountInCoins: bookingTransaction.coinsRedeemedValue,
  //         coinsRedeemed: bookingTransaction.coinsRedeemed,
  //         totalAmount: bookingTransaction.baseAmount,
  //         paymentGatewayMetaInfo: paymentResponse.paymentGatewayMetaInfo,
  //         createdAt: paymentResponse.createdAt,
  //       };
  //     } catch (error) {
  //       await trx.rollback();
  //       if (rewardsTransactionId) {
  //         await RewardServiceBurnClient.cancel(rewardsTransactionId).catch(() => {});
  //       }
  //       throw error;
  //     }
  //   }

  public resolveAirpayFailureReason(paymentTransaction: PaymentTransaction): string | undefined {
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

  public resolvePaymentFailureReason(paymentTransaction: PaymentTransaction): string | undefined {
    if (paymentTransaction.paymentGateway === PaymentGatewayEnum.PAYU) {
      const payuCallbackResponse = paymentTransaction.meta?.payuCallbackResponse;
      const verifyPaymentResponse =
        paymentTransaction.meta?.payuVerifyPaymentResponse?.transactionDetails?.[paymentTransaction.orderId];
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

  //   private async validateCoinsRedemption(customerId: number, coinsToRedeem: number): Promise<void> {
  //     const customerBalance = await RewardsService.getCustomerRewardsBalance(customerId);
  //     const availableCoins = customerBalance.coins + customerBalance.promoCoins;
  // 
  //     if (coinsToRedeem > availableCoins) {
  //       throw new UnProcessableException(`Insufficient coins. Available: ${availableCoins}, Requested: ${coinsToRedeem}`);
  //     }
  //   }
  // 
  // Orphaned: its only caller was the initiatePayment block retired earlier
  // in this migration (see the commented-out call above). Kept, not deleted,
  // in case OnArrival's own reward-service-side validation ever needs this
  // logic ported — but it reads request.customerId's completed-booking count
  // locally, which would need RewardServiceReadClient.getCompletedBookingCount
  // if ever reactivated.
  /*
  public async validateSelectedCampaigns(request: InitiatePaymentRequestType): Promise<string[]> {
    const selectedCampaigns = request.metaInfo?.selectedCampaigns;
    if (!selectedCampaigns) {
      return [];
    }

    const validationRemarks: string[] = [];

    const [customer, balance, count] = await Promise.all([
      Customer.query().where('id', request.customerId).first(),
      RewardsService.getCustomerRewardsBalance(request.customerId),
      BookingTransaction.countCompletedBookings(request.customerId),
    ]);

    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    await CustomerService.loadCustomerDetails(customer);

    const { effectiveTotalCoins } = await OnArrivalHelperService.getEffectiveOnArrivalCoins(customer, balance);
    const coinKey: CampaignCoinScenarioEnum =
      effectiveTotalCoins >= MIN_COINS_THRESHOLD ? CampaignCoinScenarioEnum.COINS : CampaignCoinScenarioEnum.NO_COINS;
    const userKey: CampaignUserTypeEnum =
      count === 0 ? CampaignUserTypeEnum.FIRST_TIME : CampaignUserTypeEnum.RETURNING;

    const config = CAMPAIGN_CONSTANTS[coinKey][userKey];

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

    // Earn campaign validations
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

    // Discount campaign validations
    if (selectedCampaigns.discountCampaign) {
      const { discountedAmount, percentagePerBooking, type } = selectedCampaigns.discountCampaign;

      if (discountedAmount !== undefined && discountedAmount > request.totalAmount) {
        validationRemarks.push(
          `Discount campaign discountedAmount (${discountedAmount}) cannot exceed totalAmount (${request.totalAmount})`,
        );
      }

      const availableDiscounts = Object.values(config.discounts);
      if (availableDiscounts.length === 0) {
        validationRemarks.push('No discount campaigns available for this user type');
      }

      if (type !== undefined || percentagePerBooking !== undefined) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const matchingDiscount = availableDiscounts.find((d: any) => {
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
  */

  //   private async createBookingTransaction(
  //     request: InitiatePaymentRequestType,
  //     trx: TransactionClientContract,
  //     campaignValidationRemarks?: string[],
  //   ): Promise<BookingTransaction> {
  //     // Generate UTR (Unique Transaction Reference) - format: CRED{timestamp}{orderId}
  //     const utr = `CRED${Date.now()}${request.orderId.slice(-6)}`;
  // 
  //     const orderAmount = request.metaInfo?.orderAmount;
  //     const selectedCampaigns = request.metaInfo?.selectedCampaigns;
  // 
  //     const convenienceFee = orderAmount?.convenienceFee ?? 0;
  //     const baseFare = orderAmount?.baseAmount ?? 0;
  //     const taxAmount = orderAmount?.totalTaxAndFee ?? 0;
  //     const normalizedDateOfTravel = Utils.normalizeDateToISODate(request.dateOfTravel) ?? request.dateOfTravel;
  // 
  //     const discountAmount = selectedCampaigns?.discountCampaign?.discountedAmount ?? 0;
  // 
  //     const coinsEarned = selectedCampaigns?.earnCampaign?.earnedCoins ?? 0;
  // 
  //     const validatedData = await validator.validate(
  //       new BookingTransactionCreateValidator({
  //         customerId: request.customerId,
  //         onArrivalOrderId: request.orderId,
  //         onArrivalTransactionId: request.transactionId,
  //         utr,
  //         dateOfTravel: normalizedDateOfTravel,
  //         baseAmount: request.totalAmount,
  //         convenienceFee,
  //         discountAmount,
  //         baseFare,
  //         taxAmount,
  //         coinsRedeemed: request.coinsRedeemed,
  //         amountRefunded: 0,
  //         coinsRedeemedValue: request.amountInCoins,
  //         finalAmount: request.amountInCash,
  //         transactionStatus: BookingTransactionStatusEnum.INITIATED,
  //         bookingStatus: BookingStatusEnum.PENDING,
  //         coinsEarnedStatus: CoinsEarnedStatusEnum.PENDING,
  //         coinsEarned,
  //         // eslint-disable-next-line @typescript-eslint/no-explicit-any
  //         flightDetails: {} as any, // can define type later
  //         meta: {
  //           onArrivalOrderId: request.orderId,
  //           onArrivalTransactionId: request.transactionId,
  //           dateOfTravel: normalizedDateOfTravel,
  //           timeoutInSeconds: request.timeoutInSeconds,
  //           paymentGatewayMetaInfo: request.metaInfo,
  //           // Store selected campaigns for later use (coin crediting, refunds)
  //           selectedCampaigns,
  //           orderAmount,
  //           utr,
  //           ...(campaignValidationRemarks ? { campaignValidationRemarks } : {}),
  //         } as BookingTransactionMetaType,
  //       }),
  //     );
  // 
  //     return BookingTransaction.create(validatedData, { client: trx });
  //   }
  // 
  //   // Coin-ledger hold has migrated to novio-reward-service, same real-time
  //   // HTTP call vouchers already make (the customer is waiting, so this can't
  //   // be async via Kafka). The local balance pre-check stays — it already
  //   // combines customer-api's remaining local buckets with reward-service's
  //   // balance (RewardsService.getCustomerRewardsBalance), so it's unaffected
  //   // by this. orderId uses bookingTransactionId, already assigned before
  //   // this point (app-generated, not DB auto-increment) — this makes the call
  //   // idempotent against a retry of the SAME booking attempt.
  //   private async holdCoinsForBooking(
  //     customerId: number,
  //     coinsToRedeem: number,
  //     bookingTransactionId: number,
  //   ): Promise<number> {
  //     if (coinsToRedeem > 0) {
  //       const customerBalance = await RewardsService.getCustomerRewardsBalance(customerId);
  //       const availableCoins = customerBalance.coins + customerBalance.promoCoins;
  // 
  //       if (coinsToRedeem > availableCoins) {
  //         throw new UnProcessableException(
  //           `Insufficient coins. Available: ${availableCoins}, Requested: ${coinsToRedeem}`,
  //         );
  //       }
  //     }
  // 
  //     const result = await RewardServiceBurnClient.initiate({
  //       customerId,
  //       coins: coinsToRedeem,
  //       orderId: `onarrival-booking-${bookingTransactionId}`,
  //       purpose: RewardsTransactionPurposeEnum.FLIGHT_BOOKING,
  //     });
  // 
  //     return result.rewardsTransactionId;
  //   }
  // 
  //   private async initiatePaymentTransaction(
  //     customer: Customer,
  //     amountInCash: number,
  //     orderId: string,
  //     bookingTransactionId: number,
  //   ): Promise<{
  //     transactionId: number;
  //     paymentGatewayMetaInfo: PaymentGatewayMetaInfoType;
  //     createdAt: string;
  //   }> {
  //     if (amountInCash === 0) {
  //       return {
  //         transactionId: 0,
  //         // eslint-disable-next-line @typescript-eslint/no-explicit-any
  //         paymentGatewayMetaInfo: { bookingTransactionId, orderId } as any,
  //         createdAt: DateTime.now().toISO(),
  //       };
  //     }
  // 
  //     const paymentInitiateResult = await PaymentGateway.initiateTransaction({
  //       customer,
  //       productType: AirpayTransactionProductTypeEnum.FLIGHT_BOOKING,
  //       bookingTransaction: {
  //         id: bookingTransactionId,
  //         amount: amountInCash,
  //       },
  //     });
  // 
  //     const paymentTransaction = await PaymentTransaction.findOneBy({
  //       orderId: PaymentGateway.getOrderId(paymentInitiateResult),
  //     });
  // 
  //     if (!paymentTransaction) {
  //       throw new UnProcessableException('Failed to create payment transaction');
  //     }
  // 
  //     return {
  //       transactionId: paymentTransaction.id,
  //       paymentGatewayMetaInfo: {
  //         gatewayOrderId: paymentTransaction.orderId,
  //         gatewayTransactionId: paymentTransaction.id,
  //       },
  //       createdAt: paymentTransaction.createdAt.toISO() as string,
  //     };
  //   }
  // 
  //   private async updateBookingTransactionWithAirpay(
  //     bookingTransaction: BookingTransaction,
  //     transactionId: number,
  //     rewardsTransactionId: number,
  //     trx: TransactionClientContract,
  //   ): Promise<void> {
  //     const meta = bookingTransaction.getMeta();
  // 
  //     bookingTransaction.transactionId = transactionId;
  //     bookingTransaction.rewardsTransactionId = rewardsTransactionId;
  //     bookingTransaction.meta = {
  //       ...meta,
  //       transactionId: transactionId,
  //     } as BookingTransactionMetaType;
  //     await bookingTransaction.useTransaction(trx).save();
  //   }
  // 
  public async getPaymentTransactionDetails(
    transactionId: number,
    appVersion?: string,
  ): Promise<{
    airpayTransactionId: number;
    transactionId: number;
    orderId: string;
    transactionStatus: string;
    amount: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    paymentData: any;
    onArrivalOrderId: string | null;
    chmod?: AirpayChmodEnum;
    paymentGateway: PaymentGatewayEnum;
    enforcePaymentList?: EnforcePaymentListItemType[];
    disableHardwareBackButton?: boolean;
  }> {
    const paymentTransaction = await PaymentTransaction.query().where('id', transactionId).preload('customer').first();

    if (!paymentTransaction) {
      throw new UnProcessableException(`Payment transaction not found for ID: ${transactionId}`);
    }

    let paymentData = paymentTransaction.meta?.initiateTransactionData;

    if (appVersion && !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.PAYU_ROLLOUT_APP_VERSION)) {
      if (paymentTransaction.paymentGateway !== PaymentGatewayEnum.AIRPAY) {
        const initiateTransactionData = await AirpayService.initiateTransaction(
          {
            customer: paymentTransaction.customer,
            productType: AirpayTransactionProductTypeEnum.FLIGHT_BOOKING,
            bookingTransaction: {
              id: paymentTransaction.bookingTransactionId,
              amount: paymentTransaction.amount,
            },
          },
          true,
          paymentTransaction.orderId,
        );

        Object.assign(paymentTransaction, {
          paymentGateway: PaymentGatewayEnum.AIRPAY,
          meta: { ...paymentTransaction.meta, initiateTransactionData },
        });

        await paymentTransaction.save();

        await paymentTransaction.refresh();
        paymentData = paymentTransaction.meta?.initiateTransactionData;
      }
    }

    if (!paymentData) {
      throw new UnProcessableException('Payment data not found for this transaction');
    }

    // BookingTransaction now lives in reward-service — bridge instead of the
    // local query that silently found nothing for any post-migration booking.
    const bookingTransaction = await RewardServiceReadClient.getBookingTransactionByTransactionId(transactionId);
    const paymentMethod = await PaymentGateway.getPaymentMethod(
      paymentTransaction.productType,
      paymentTransaction.paymentGateway,
    );

    return {
      airpayTransactionId: paymentTransaction.id,
      transactionId: paymentTransaction.id,
      orderId: paymentTransaction.orderId,
      transactionStatus: paymentTransaction.transactionStatus,
      amount: paymentTransaction.amount,
      paymentData,
      onArrivalOrderId: bookingTransaction?.onArrivalOrderId ?? null,
      paymentGateway: paymentTransaction.paymentGateway,
      ...paymentMethod,
      disableHardwareBackButton: true, // Block hardware back button on payment screen to prevent accidental exits
    };
  }

  public async calculateEarnedCampaigns(
    customerId: number,
    bookingTransactionId: number,
  ): Promise<EarnedCampaignMetaType[]> {
    // BookingTransaction now lives in reward-service — bridge instead of a
    // local query that always counted 0 for a post-migration booking,
    // misclassifying every returning customer as first-time (wrong
    // campaign/coin % sent to OnArrival in the payment-success webhook).
    const [count, customerBalance, customer] = await Promise.all([
      RewardServiceReadClient.getCompletedBookingCount(customerId, bookingTransactionId),
      RewardsService.getCustomerRewardsBalance(customerId),
      Customer.query().where('id', customerId).first(),
    ]);

    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    await CustomerService.loadCustomerDetails(customer);

    const isFirstTimeUser = count === 0;

    // Non-carded customers are treated as having 0 coins for OnArrival campaign purposes
    const { effectiveTotalCoins } = await OnArrivalHelperService.getEffectiveOnArrivalCoins(customer, customerBalance);

    // Determine coin scenario: NO_COINS (<5 coins) vs COINS (5+ coins)
    const coinKey: CampaignCoinScenarioEnum =
      effectiveTotalCoins >= MIN_COINS_THRESHOLD ? CampaignCoinScenarioEnum.COINS : CampaignCoinScenarioEnum.NO_COINS;
    const userKey: CampaignUserTypeEnum = isFirstTimeUser
      ? CampaignUserTypeEnum.FIRST_TIME
      : CampaignUserTypeEnum.RETURNING;

    const config = CAMPAIGN_CONSTANTS[coinKey][userKey];

    // Return earn campaign only (discount campaigns are for pre-booking display)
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

}
export default new BookingsPaymentService();
