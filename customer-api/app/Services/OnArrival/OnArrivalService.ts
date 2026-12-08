import Config from '@ioc:Adonis/Core/Config';
import Event from '@ioc:Adonis/Core/Event';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { DateTime } from 'luxon';
import _ from 'lodash';
import { OnArrivalConfig } from 'config/onArrival';
import JwtTokenService from './JwtTokenService';
import BookingsPaymentService from './BookingsPaymentService';
import OnArrivalLoggerService from './OnArrivalLoggerService';
import Mobile from 'App/Models/Mobile';
import Customer from 'App/Models/Customer';
import RewardServiceReadClient from '../RewardServiceReadClient';
import ComponentData from 'App/Models/ComponentData';
import RewardsService from 'App/Services/RewardsService';
import ScreenViewService from 'App/Services/ScreenViewService';
import ComponentDataService from 'App/Services/ComponentDataService';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { HttpStatusCode } from 'Contracts/constants/HttpStatusCodes';
import {
  COINS_CONVERSION_RATE_PER_INR,
  CAMPAIGN_CONSTANTS,
  MIN_COINS_THRESHOLD,
  TRAVEL_PROMO_COINS_SOURCE,
  TRAVEL_PROMO_COINS_VALIDITY_DAYS,
  TRAVEL_PROMO_COINS_AMOUNT,
} from 'Contracts/constants/OnArrival';
import {
  OnArrivalTokenResponseType,
  OnArrivalProfileResponseType,
  // OnArrivalInitiatePaymentResponseType no longer used — see retired initiatePayment() above.
  OnArrivalGetAirpayDetailsResponseType,
} from 'Contracts/types/OnArrival';
import { RewardsTransactionPurposeEnum, RewardsTransactionTypeEnum } from 'Contracts/enums/Rewards';
import RewardServiceBurnClient from '../RewardServiceBurnClient';
import { ComponentDataIdEnum, UserCategoryEnum, AppThemeEnum } from 'Contracts/enums/ScreenView';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import CustomerScreenViewService, { ScreenViewResponseType } from 'App/Services/CustomerScreenViewService';

import CustomerService from '../CustomerService';
import {
  CampaignCoinScenarioEnum,
  CampaignUserTypeEnum,
  UserTagEnum,
  ApplicableEntityEnum,
} from 'Contracts/enums/OnArrival';
import OnArrivalHelperService from './OnArrivalHelperService';
import Utils from 'App/Utils/Utils';
import RewardsTransactionService from '../RewardsTransactionService';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import IobCustomerDetail from '../../Models/IobCustomerDetail';
import { IobStatusEnum } from '../../../contracts/enums/Iob';
import NovioCardsService from '../NovioCardsService';

type TravelPromoCoinsEligibilityResult = {
  isEligible: boolean;
  ineligibilityReason?: 'CARD_NOT_ISSUED' | 'ALREADY_BOOKED_FLIGHT' | 'REWARDS_ALREADY_CREDITED';
  existingBalance: number;
  cardId?: string;
};

class OnArrivalService {
  public async generateToken(user: Mobile): Promise<OnArrivalTokenResponseType> {
    const startTime = process.hrtime.bigint();

    try {
      const customer = await CustomerService.getCustomer({ mobile: user });

      const config: OnArrivalConfig = Config.get('onArrival');

      const userId = customer.code;

      const token = await JwtTokenService.generateToken(userId);

      const webViewUrl = Utils.getOnArrivalApiEndpointUrl();

      const result = {
        token,
        userId,
        organizationId: config.organizationId,
        organizationCode: config.organizationCode,
        webViewUrl,
      };

      const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_GENERATE_TOKEN,
        responseTime,
        status: 'success',
        payload: { mobile: user.mobile },
        response: { userId, customerId: customer.id, customerCode: customer.code },
      });

      return result;
    } catch (error) {
      const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_GENERATE_TOKEN,
        responseTime,
        status: 'error',
        payload: { mobile: user.mobile },
        error: { message: error.message, status: error.status },
      });

      throw error;
    }
  }

  public async getProfile(
    request: HttpContextContract['request'],
    customer: Customer,
  ): Promise<OnArrivalProfileResponseType> {
    const startTime = process.hrtime.bigint();

    const log = await OnArrivalLoggerService.createLog({
      request,
      customerId: customer.id,
    });

    try {
      await customer.load('mobile');
      await CustomerService.loadCustomerDetails(customer);
      const [balance, count] = await Promise.all([
        RewardsService.getCustomerRewardsBalance(customer.id),
        RewardServiceReadClient.getCompletedBookingCount(customer.id),
      ]);
      // Non-carded customers are treated as having 0 coins for OnArrival campaign purposes
      const { hasCardIssued, effectiveTotalCoins } = await OnArrivalHelperService.getEffectiveOnArrivalCoins(
        customer,
        balance,
      );

      // Determine coin scenario: NO_COINS (<5 coins) vs COINS (5+ coins)
      const coinKey: CampaignCoinScenarioEnum =
        effectiveTotalCoins >= MIN_COINS_THRESHOLD ? CampaignCoinScenarioEnum.COINS : CampaignCoinScenarioEnum.NO_COINS;

      // Use booking count from parallelized query
      const isFirstTimeUser = count === 0;
      const userKey: CampaignUserTypeEnum = isFirstTimeUser
        ? CampaignUserTypeEnum.FIRST_TIME
        : CampaignUserTypeEnum.RETURNING;

      // Generate user tags based on profile characteristics
      const tags: string[] = [];
      if (isFirstTimeUser) {
        tags.push(UserTagEnum.FIRST_TIME_USER);
      } else {
        tags.push(UserTagEnum.RETURNING_USER);
      }

      // Build user profile from Customer data
      const userProfile = {
        id: customer.code,
        username: `${customer?.firstName || ''} ${customer?.lastName || ''}`.trim(),
        email: customer.email,
        mobile: customer.mobile?.mobile?.toString() || '',
        firstName: customer.firstName || '',
        lastName: customer?.lastName || '',
        dateOfBirth: customer.birthDate?.toFormat('yyyy-MM-dd') || '',
        gender: (customer.gender || '') as string,
        tags,
      };

      const config = CAMPAIGN_CONSTANTS[coinKey][userKey];

      const earn = [
        {
          type: config.earn.type,
          offerType: config.earn.offerType,
          campaignName: config.campaignName,
          displayMessage: config.earn.displayMessage,
          percentagePerBooking: config.earn.percentage / 5, // Convert percentage to per booking basis (e.g., 10% cashback means 2% per booking if we assume 5 bookings to reach max)
          isVisible: true,
          order: 3, // Earn is always last in the order
        },
      ];

      const discounts = Object.entries(config.discounts).map(([, discountConfig]) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const discount = discountConfig as any;
        return {
          type: discount.type,
          offerType: discount.offerType,
          percentagePerBooking: discount.percentage,
          maxAmountPerBooking: discount.maxAmountPerBooking,
          displayMessage: discount.displayMessage,
          subDisplayMessage: discount.subDisplayMessage,
          order: 1,
          applicableEntity: discount.applicableEntity || [ApplicableEntityEnum.FLIGHT],
        };
      });

      const burn =
        config.burn && 'type' in config.burn
          ? {
              type: config.burn.type,
              offerType: config.burn.offerType,
              displayMessage: config.burn.displayMessage,
              subDisplayMessage: config.burn.subDisplayMessage,
              order: 2,
              coinsBalance: effectiveTotalCoins,
              convertionPerInrValue: COINS_CONVERSION_RATE_PER_INR,
              maxBurnPercentagePerBooking: config.burn.maxBurnPercentage,
            }
          : {
              coinsBalance: effectiveTotalCoins,
              convertionPerInrValue: COINS_CONVERSION_RATE_PER_INR,
            };

      const campaigns = [{ earn, discounts, burn }];

      const result = {
        user: userProfile,
        campaigns,
      };

      const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
      await OnArrivalLoggerService.updateLog(log.id, {
        responsePayload: result,
        responseStatusCode: HttpStatusCode.OK,
        responseTimeMs: responseTime,
        error: false,
      });

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_GET_PROFILE,
        responseTime,
        status: 'success',
        payload: { customerId: customer.id, customerCode: customer.code },
        response: { hasCampaigns: true, totalCoins: effectiveTotalCoins, isCarded: !!hasCardIssued },
      });

      return result;
    } catch (error) {
      const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
      await OnArrivalLoggerService.updateLog(log.id, {
        responsePayload: { error: 'Failed to fetch profile' },
        responseStatusCode: error.status || HttpStatusCode.INTERNAL_SERVER_ERROR,
        responseTimeMs: responseTime,
        error: true,
        errorMessage: error.message,
      });

      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_GET_PROFILE,
        responseTime,
        status: 'error',
        payload: { customerId: customer.id },
        error: { message: error.message, status: error.status },
      });

      throw error;
    }
  }

  private getIssuedCardId(customer: Customer, iobCustomerDetail: IobCustomerDetail | null): string | undefined {
    if (customer.customerSbmLeadDetails?.cardIssued && !customer.customerSbmSummary?.cardClosed) {
      return customer.customerSbmLeadDetails.cardId;
    }
    if (customer.customerDcbLeadDetails?.cardIssued && !customer.customerDcbSummary?.cardClosed) {
      return customer.customerDcbLeadDetails.creditCardVariant;
    }
    if (customer.customerYesBankLeadDetails?.status === YesCustomerStatusEnum.CARD_ISSUED) {
      return customer.customerYesBankLeadDetails.creditCardVariant;
    }

    const isIobIssued = iobCustomerDetail && iobCustomerDetail?.status === IobStatusEnum.CARD_ISSUED;

    if (isIobIssued) {
      return iobCustomerDetail?.creditCardVariant;
    }

    return undefined;
  }

  public async checkTravelPromoCoinsEligibility(customer: Customer): Promise<TravelPromoCoinsEligibilityResult> {
    const customerBalance = await RewardsService.getCustomerRewardsBalance(customer.id);
    const existingBalance = customerBalance.coins + customerBalance.promoCoins;
    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    const cardId = this.getIssuedCardId(customer, iobCustomerDetail);
    const hasCardIssued = await NovioCardsService.hasAnyNovioCardIssued(customer);

    if (!hasCardIssued) {
      return { isEligible: false, ineligibilityReason: 'CARD_NOT_ISSUED', existingBalance };
    }

    const completedBookingsCount = await RewardServiceReadClient.getCompletedBookingCount(customer.id);
    if (completedBookingsCount > 0) {
      return { isEligible: false, ineligibilityReason: 'ALREADY_BOOKED_FLIGHT', existingBalance, cardId };
    }

    // Checked via reward-service bucket existence now — the local
    // RewardsTransaction row this used to query no longer exists, and a
    // bucket is a reliable, permanent signal either way (never deleted
    // once created, covers customers credited before the Travel Promo
    // Coins backfill too — see hasRewardsSummaryBucket's doc comment).
    const hasCoinsAlreadyCredited = await RewardServiceBurnClient.hasRewardsSummaryBucket(
      customer.id,
      TRAVEL_PROMO_COINS_SOURCE,
    );

    if (hasCoinsAlreadyCredited) {
      return { isEligible: false, ineligibilityReason: 'REWARDS_ALREADY_CREDITED', existingBalance, cardId };
    }

    return { isEligible: true, existingBalance, cardId };
  }

  private async trackTravelPromoCoinsEligibilityCheck(
    customer: Customer,
    result: TravelPromoCoinsEligibilityResult,
  ): Promise<void> {
    const data = {
      isEligible: result.isEligible ? 'yes' : 'no',
      ineligibilityReason: result.ineligibilityReason,
      existingBalance: result.existingBalance,
      cardId: result.cardId,
      userId: customer.code,
    };

    Event.emit('clevertap:travel_promo_coins_eligibility_check', {
      ...data,
      customerId: customer.id,
      step: CleverTapEventEnum.TRAVEL_PROMO_COINS_ELIGIBILITY_CHECK,
    });

    Event.emit('mixpanel:travel_promo_coins_eligibility_check', {
      ...data,
      customerId: customer.id,
      step: MixPanelEventsEnum.TRAVEL_PROMO_COINS_ELIGIBILITY_CHECK,
    });
  }

  private trackTravelPromoCoinsCredited(
    customer: Customer,
    result: {
      creditDate: DateTime;
      expiryDate: DateTime;
      creditStatus: 'success' | 'failed';
      failedReason?: string;
    },
  ): void {
    const data = {
      coinsStatus: 'credited',
      creditDate: result?.creditDate?.toISO() || undefined,
      expiryDate: result?.expiryDate?.toISO() || undefined,
      source: 'travel',
      creditStatus: result.creditStatus,
      failedReason: result.failedReason,
    };

    Event.emit('clevertap:travel_promo_coins_credited', {
      ...data,
      customerId: customer.id,
      step: CleverTapEventEnum.TRAVEL_PROMO_COINS_CREDITED,
    });

    Event.emit('mixpanel:travel_promo_coins_credited', {
      ...data,
      customerId: customer.id,
      step: MixPanelEventsEnum.TRAVEL_PROMO_COINS_CREDITED,
    });
  }

  public async getTravelCoinDetails(user: Mobile): Promise<ScreenViewResponseType[] | null> {
    const customer = await CustomerService.getCustomer({ mobile: user });
    await CustomerService.loadCustomerDetails(customer);
    const travelPromoCoinsResult = await this.checkTravelPromoCoinsEligibility(customer);
    await this.trackTravelPromoCoinsEligibilityCheck(customer, travelPromoCoinsResult);
    if (!travelPromoCoinsResult.isEligible) {
      return null;
    }

    const creditDate = DateTime.now();
    const expiryDate = creditDate.plus({ days: TRAVEL_PROMO_COINS_VALIDITY_DAYS }).endOf('day');

    try {
      await RewardsTransactionService.creditRewardsTransaction({
        payload: {
          customerId: customer.id,
          coins: TRAVEL_PROMO_COINS_AMOUNT,
          type: RewardsTransactionTypeEnum.CREDIT,
          purpose: RewardsTransactionPurposeEnum.PROMO_EARNED,
          source: TRAVEL_PROMO_COINS_SOURCE,
          displayMessage: 'novio travel promo coins',
          startDate: creditDate.startOf('day'),
          endDate: expiryDate,
        },
      });
    } catch (error) {
      this.trackTravelPromoCoinsCredited(customer, {
        creditDate,
        expiryDate,
        creditStatus: 'failed',
        failedReason: error.message,
      });
    }

    this.trackTravelPromoCoinsCredited(customer, {
      creditDate,
      expiryDate,
      creditStatus: 'success',
    });

    const screenView = await ScreenViewService.filterScreenViewByScreenAndUserCategoryIdAndTheme(
      CustomerScreenEnum.TRAVEL_PROMO_COINS_BOTTOM_SHEET,
      UserCategoryEnum.CARD_ISSUED_USER,
      customer,
      AppThemeEnum.DARK,
    );

    const viewComponents = screenView?.componentDetails?.data ?? [];
    const componentDataIds = viewComponents
      .flatMap((component) => component.items ?? [])
      .map((item) => item.id)
      .filter((id): id is ComponentDataIdEnum => !!id);

    if (!componentDataIds.length) {
      return null;
    }

    const componentDataRows = await ComponentDataService.getComponentsDataByIds(componentDataIds);
    const formattedExpiryDate = Utils.formatDateWithOrdinal(expiryDate, 'LLLL');
    componentDataRows.forEach((row) => {
      if (row.values.title) {
        row.values.title = row.values.title.replace('#parameter#', formattedExpiryDate);
      }
    });

    const processedComponents = _.keyBy(componentDataRows, 'id') as Record<ComponentDataIdEnum, ComponentData>;
    return CustomerScreenViewService.formatAndOrderComponents(viewComponents, processedComponents);
  }

  // processWebhook/processNotification retired — OnArrival now calls
  // novio-reward-service directly for these (onarrival_webhook_service.ts /
  // onarrival_notification_service.ts there), which closes the split-brain
  // gap where this local BookingTransaction lookup would find nothing for a
  // booking created via the migrated payment/init flow.

  // initiatePayment retired — OnArrival now calls novio-reward-service's
  // POST onarrival/v1/payment/init directly (JWT-gated there too). Found
  // still live well after reward-service's version had already been built,
  // tested, and in production use — both were reachable simultaneously,
  // which meant this local implementation could silently create a
  // BookingTransaction row here (via BookingsPaymentService.initiatePayment,
  // itself now retired too) instead of in reward-service.
  // public async initiatePayment(
  //   request: HttpContextContract['request'],
  //   customerId: number,
  // ): Promise<OnArrivalInitiatePaymentResponseType> {
  //   const startTime = process.hrtime.bigint();
  //
  //   const log = await OnArrivalLoggerService.createLog({
  //     request,
  //     customerId,
  //   });
  //
  //   try {
  //     const {
  //       amountInCash,
  //       amountInCoins,
  //       coinsRedeemed,
  //       totalAmount,
  //       orderId,
  //       timeoutInSeconds,
  //       userId,
  //       transactionId,
  //       dateOfTravel,
  //       metaInfo,
  //     } = request.body();
  //
  //     const result = await BookingsPaymentService.initiatePayment({
  //       customerId,
  //       amountInCash,
  //       amountInCoins,
  //       coinsRedeemed,
  //       totalAmount,
  //       orderId,
  //       timeoutInSeconds,
  //       userId,
  //       transactionId,
  //       dateOfTravel,
  //       metaInfo,
  //     });
  //
  //     const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
  //     await OnArrivalLoggerService.updateLog(log.id, {
  //       bookingTransactionId: result.paymentId, // bookingTransactionId
  //       responsePayload: result,
  //       responseStatusCode: HttpStatusCode.OK,
  //       responseTimeMs: responseTime,
  //       error: false,
  //     });
  //
  //     MonitoringService.logMetric({
  //       code: MonitoringCode.ON_ARRIVAL_INITIATE_PAYMENT,
  //       responseTime,
  //       status: 'success',
  //       payload: { orderId, totalAmount, customerId },
  //       response: result,
  //     });
  //
  //     return result;
  //   } catch (error) {
  //     const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
  //     await OnArrivalLoggerService.updateLog(log.id, {
  //       responsePayload: { error: 'Payment initiation failed' },
  //       responseStatusCode: error.status || HttpStatusCode.INTERNAL_SERVER_ERROR,
  //       responseTimeMs: responseTime,
  //       error: true,
  //       errorMessage: error.message,
  //     });
  //
  //     MonitoringService.logMetric({
  //       code: MonitoringCode.ON_ARRIVAL_INITIATE_PAYMENT,
  //       responseTime,
  //       status: 'error',
  //       payload: request.body(),
  //       error: { message: error.message, status: error.status },
  //     });
  //
  //     throw error;
  //   }
  // }

  // getPaymentStatus/initiateRefund/getRefundDetails/getTransactionStatus
  // retired — OnArrival now calls novio-reward-service directly for these
  // (app/services/onarrival_service.ts there).

  public async getAirpayTransactionDetails(
    transactionId: string,
    appVersion?: string,
  ): Promise<OnArrivalGetAirpayDetailsResponseType> {
    const startTime = process.hrtime.bigint();

    try {
      // BookingTransaction now lives in reward-service — this lookup only
      // ever enriches the monitoring log below (the actual response comes
      // from BookingsPaymentService.getPaymentTransactionDetails, which
      // already bridges), so a local query here silently logged
      // undefined customerId/customerCode for every post-migration booking.
      const bookingTransaction = await RewardServiceReadClient.getBookingTransactionByTransactionId(
        Number(transactionId),
      );
      const customer = bookingTransaction ? await Customer.find(bookingTransaction.customerId) : null;

      const result = await BookingsPaymentService.getPaymentTransactionDetails(Number(transactionId), appVersion);

      const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_GET_PAYMENT_TRANSACTION_DETAILS,
        responseTime,
        status: 'success',
        payload: { transactionId },
        response: {
          success: true,
          customerId: bookingTransaction?.customerId,
          customerCode: customer?.code,
        },
      });

      return result;
    } catch (error) {
      const responseTime = OnArrivalLoggerService.getResponseTime(startTime);
      MonitoringService.logMetric({
        code: MonitoringCode.ON_ARRIVAL_GET_PAYMENT_TRANSACTION_DETAILS,
        responseTime,
        status: 'error',
        payload: { transactionId },
        error: { message: error.message, status: error.status },
      });

      throw error;
    }
  }

}

export default new OnArrivalService();
