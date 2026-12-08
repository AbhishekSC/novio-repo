import _ from 'lodash';

import CleverTapRequestResponseLog, { CleverTapEventTypeEnum } from 'App/Models/CleverTapRequestResponseLog';
import { CleverTapApiResponseStatusEnum, CleverTapEventEnum, CleverTapTypeEnum } from './contract/enums';
import { CrossSellEventMappings } from '../../../contracts/enums/ScreenView';
import UploadEventService, { UploadEventRequestDataType } from './uploadEvent';
import UploadProfileService, { UploadProfileRequestDataType } from './uploadProfile';
import UploadProfileBulkService, { UploadProfileBulkRequestDataType } from './uploadProfileBulk';
import Customer from 'App/Models/Customer';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import Mobile from 'App/Models/Mobile';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import AirpayService from 'App/Services/PaymentGateway/AirpayService';
import { DcbSpenseWebhookNameEnum } from 'Contracts/enums/DcbSpense';
import {
  CustomerLeadSourceTypeEnum,
  SpenseWebhookEventDataCodeEnum,
  SpenseWebhookNameEnum,
} from 'Contracts/enums/SbmSpense';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { DateTime } from 'luxon';
import { CleverTapQueueOptions } from 'App/Queues/CleverTapQueue';
import {
  CustomerUpiAccountTypeEnum,
  NovioCardUpiStatusEnum,
  UpiWebhookEventQueueEventEnum,
} from 'Contracts/enums/OliveUpi';
import FixedDepositMaster from 'App/Models/FixedDepositMaster';
import PersonalLoanMaster from 'App/Models/PersonalLoanMaster';
import { CustomerScreenEnum, EmailSourceEnum, NovioLenderEnum } from 'Contracts/enums/Customer';
import UnregisteredCustomerService from 'App/Services/UnregisteredCustomerService';
import ValuePackService from 'App/Services/ValuePackService';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { DashboardSectionEnum } from 'App/Models/DashboardSection';
import FetchCustomerLeadDetails from '../CredilioApi/FetchCustomerLeadDetails';
import { LenderEnum } from 'Contracts/enums/Lender';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import Utils from 'App/Utils/Utils';
import BureauReportService from 'App/Services/BureauReportService';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import SbmCustomerWelcomeOfferService from 'App/Services/SbmCustomerWelcomeOfferService';
import CustomerSpenseService from 'App/Services/CustomerSpenseService';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import { OliveUpiWebhookLogTransactionTypeEnum } from 'Contracts/enums/OliveUpi';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { ReferEarnRecipientEnum } from 'Contracts/enums/ReferEarnEnum';
import { DcbSpenseWebookEventAttributeType } from 'Contracts/types/DcbSpense';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import { BureauRatingEnum, BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import ReferEarnService from 'App/Services/ReferEarnService';
import CustomerUpiAccount from 'App/Models/CustomerUpiAccount';

export enum UploadStatusEnum {
  PARTIAL_SUCCESS = 'PARTIAL_SUCCESS',
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}
export type UploadProfileDataType = {
  payload: Omit<UploadProfileRequestDataType, 'timestamp'>;
  eventName: CleverTapEventEnum | string;
};

export type UploadProfileBulkDataType = {
  payload: { profiles: Record<string, unknown>[] };
  eventName: CleverTapEventEnum | string;
};

export type UploadEventDataType = {
  payload: Omit<UploadEventRequestDataType, 'timestamp'>;
};

export type CleverTapQueuePayload = {
  profileData?: UploadProfileDataType;
  eventData?: UploadEventDataType;
};

export type CleverTapCustomerEventPayloadType = {
  id: number;
  customerRegistrationId?: number;
  name?: string;
  phone: number;
  screenName?: string | null;
  status?: string;
  code?: string;
};

export type CleverTapValuePackStatusPayloadType = {
  orderId?: string;
  customerId: number;
  customerValuePackId?: number;
};

export type CleverTapPurchasePackEventPayloadType = {
  customerId: number;
  numberOfValuePackPurchased: number;
  totalAmountOfValuePackPurchased: number;
};

export type CleverTapNeedAttentionPayloadType = {
  customerId: number;
  pendingActions: number;
};

export type RegistrationSuccessOptions = {
  customerId: number;
  journeyType?: SpenseJourneyTypeEnum;
  timestamp?: DateTime;
  sourceType?: CustomerLeadSourceTypeEnum;
};

export type CleverTapPurchasedBrandPackDetailsPayloadType = {
  customerId: number;
  orderId: string;
};

export type ClevertapSpenseWebhookPayloadType = {
  customerId: number;
  webhookData: SpenseWebookEventAttributeType;
  webhookName: SpenseWebhookNameEnum;
  eventName: CleverTapEventEnum;
  journeyType?: SpenseJourneyTypeEnum;
  email: string;
  sbmLeadWebResumeUrl?: string;
  dcbLeadWebResumeUrl?: string;
  timestamp?: DateTime | string;
  isSbmVisa2Rupay?: boolean;
  lenderName?: string;
};

export type EmailCapturePayloadType = {
  customerId: number;
  email?: string;
  emailSource: EmailSourceEnum;
  journeyType: SpenseJourneyTypeEnum;
  sourceType?: CustomerLeadSourceTypeEnum;
  organizationName?: string;
  channelName?: string;
};

export type ClevertapDcbSpenseWebhookPayloadType = {
  customerId: number;
  webhookData: DcbSpenseWebookEventAttributeType;
  webhookName: DcbSpenseWebhookNameEnum;
  eventName: CleverTapEventEnum;
  journeyType?: SpenseJourneyTypeEnum;
  email: string;
  timestamp?: DateTime | string;
};

type CardIssuedReferralDetailsType = {
  referrerNovioCode: string;
  campaignId: string | null;
  refereeAmount: number;
  refereeCoin: number;
};

const CleverTapApiCodeMappings = {
  [CleverTapEventTypeEnum.UPLOAD_EVENT]: MonitoringCode.CLEVERTAP_UPLOAD_EVENT,
  [CleverTapEventTypeEnum.UPLOAD_PROFILE]: MonitoringCode.CLEVERTAP_UPLOAD_PROFILE,
};

class CleverTapService {
  public getCleverTapApiCode(code: CleverTapEventTypeEnum): MonitoringCode {
    return CleverTapApiCodeMappings[code];
  }

  public async uploadEvent(
    { payload }: UploadEventDataType,
    timestamp?: DateTime | string,
    customerId?: number,
  ): Promise<UploadStatusEnum> {
    const type = CleverTapEventTypeEnum.UPLOAD_EVENT;

    try {
      const timestampInMillis = !timestamp
        ? Date.now()
        : typeof timestamp === 'string'
        ? DateTime.fromISO(timestamp).toMillis()
        : timestamp.toMillis();

      const uploadEventRequestData: UploadEventRequestDataType = {
        ...payload,
        timestamp: timestampInMillis / 1000,
      };
      const uploadEventService = new UploadEventService();
      const uploadEventResponse = await uploadEventService.call(uploadEventRequestData);
      await CleverTapRequestResponseLog.validateCreate({
        type,
        step: payload.eventName,
        request: payload,
        customerId,
        ...uploadEventResponse,
      });
      MonitoringService.logMetric({
        code: this.getCleverTapApiCode(type),
        responseTime: uploadEventResponse.responseTime,
        status: 'success',
      });

      if (uploadEventResponse.response?.status === CleverTapApiResponseStatusEnum.FAIL) {
        return UploadStatusEnum.TECHNICAL_ERROR;
      }
      return UploadStatusEnum.SUCCESS;
    } catch (error) {
      await this.storeError({
        error,
        type,
      });
      return UploadStatusEnum.TECHNICAL_ERROR;
    }
  }

  public async uploadProfile(
    { payload, eventName }: UploadProfileDataType,
    customerId?: number,
  ): Promise<UploadStatusEnum> {
    const type = CleverTapEventTypeEnum.UPLOAD_PROFILE;
    try {
      const uploadProfileRequestData: UploadProfileRequestDataType = {
        ...payload,
        timestamp: Date.now() / 1000,
      };
      const uploadProfileService = new UploadProfileService();
      const uploadProfileResponse = await uploadProfileService.call(uploadProfileRequestData);

      await CleverTapRequestResponseLog.validateCreate({
        type,
        step: eventName,
        request: payload,
        customerId,
        ...uploadProfileResponse,
      });
      if (uploadProfileResponse.response?.status === CleverTapApiResponseStatusEnum.FAIL) {
        MonitoringService.logMetric({ code: this.getCleverTapApiCode(type), status: 'error', error: {} });
        return UploadStatusEnum.TECHNICAL_ERROR;
      }
      MonitoringService.logMetric({
        code: this.getCleverTapApiCode(type),
        responseTime: uploadProfileResponse.responseTime,
        status: 'success',
      });
      return UploadStatusEnum.SUCCESS;
    } catch (error) {
      await this.storeError({
        error,
        type,
      });
      return UploadStatusEnum.TECHNICAL_ERROR;
    }
  }

  public async uploadProfileBulk({ payload, eventName }: UploadProfileBulkDataType): Promise<UploadStatusEnum> {
    const type = CleverTapEventTypeEnum.UPLOAD_PROFILE;
    try {
      const uploadProfileBulkRequestData: UploadProfileBulkRequestDataType = {
        profiles: payload.profiles.map((p) => ({
          type: (p.type as CleverTapTypeEnum | undefined) || CleverTapTypeEnum.PROFILE,
          timestamp: Date.now() / 1000,
          identity: p.identity as string,
          profileData: (p.profileData as Record<string, unknown>) || {},
        })),
      };
      const uploadProfileBulkService = new UploadProfileBulkService();
      const uploadProfileResponse = await uploadProfileBulkService.call(uploadProfileBulkRequestData);

      await CleverTapRequestResponseLog.validateCreate({
        type,
        step: eventName,
        request: payload,
        customerId: null,
        ...uploadProfileResponse,
      });
      if (uploadProfileResponse.response?.status === CleverTapApiResponseStatusEnum.FAIL) {
        MonitoringService.logMetric({ code: this.getCleverTapApiCode(type), status: 'error', error: {} });
        return UploadStatusEnum.TECHNICAL_ERROR;
      }
      MonitoringService.logMetric({
        code: this.getCleverTapApiCode(type),
        responseTime: uploadProfileResponse.responseTime,
        status: 'success',
      });
      return UploadStatusEnum.SUCCESS;
    } catch (error) {
      await this.storeError({
        error,
        type,
      });
      return UploadStatusEnum.TECHNICAL_ERROR;
    }
  }

  private async storeError({
    error,
    type,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    type: CleverTapEventTypeEnum;
  }): Promise<void> {
    const message =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    MonitoringService.logMetric({ code: this.getCleverTapApiCode(type), status: 'error', error });

    await CleverTapRequestResponseLog.validateCreate({
      type,
      errorDetails: { message },
    });
  }

  public async handleValuePackPayment({
    orderId,
    customerId,
    customerValuePackId,
  }: CleverTapValuePackStatusPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.CT_VALUE_PACK_PAYMENT;
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      let eventData;
      if (orderId) {
        const transaction = await PaymentTransaction.findOneBy({ orderId: orderId });
        if (!transaction) {
          throw new Error('Value Pack Transaction Not Found');
        }

        const paymentStatus = AirpayService.getCustomerValuePackDisplayStatus(transaction?.transactionStatus);

        eventData = {
          payload: {
            eventName,
            identity: `${customer?.code}`,
            eventData: {
              Phone: `+91${mobile?.mobile}`,
              Name: _.startCase(_.lowerCase(customer?.fullName)),
              first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
              last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
              value_pack_name: transaction?.meta?.valuePack?.name,
              value_pack_amount: transaction?.meta?.valuePack?.buyForAmount,
              payment_status: paymentStatus,
            },
          },
        };
      } else if (customerValuePackId) {
        const valuePack = await CustomerValuePack.findOneBy({ id: customerValuePackId });
        if (!valuePack) {
          throw new Error('Value Pack Transaction Not Found');
        }

        eventData = {
          payload: {
            eventName,
            identity: `${customer?.code}`,
            eventData: {
              Phone: `+91${mobile?.mobile}`,
              Name: _.startCase(_.lowerCase(customer?.fullName)),
              first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
              last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
              value_pack_name: valuePack?.valuePack?.name,
              value_pack_amount: valuePack?.meta?.isComplementary ? 0 : valuePack?.price,
              payment_status: valuePack?.transactionStatus,
            },
          },
        };
      } else {
        throw new Error('No Transaction or Value Pack ID passed');
      }

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: `${_.startCase(_.lowerCase(customer?.fullName))}`,
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handlePurchasedValuePacks({
    customerId,
    numberOfValuePackPurchased,
    totalAmountOfValuePackPurchased,
  }: CleverTapPurchasePackEventPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.CT_PURCHASED_VALUE_PACKS;
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            number_of_value_pack_purchased: numberOfValuePackPurchased,
            total_amount_of_value_pack_purchased: totalAmountOfValuePackPurchased,
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNeedAttention({
    customerId,
    pendingActions,
  }: CleverTapNeedAttentionPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.CT_NEED_ATTENTION;
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            screen_name: `need attention`,
            count_of_pending_actions: pendingActions,
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  private async getReferrerCustomer(referralCode?: string | null): Promise<Customer | null> {
    if (!referralCode) {
      return null;
    }
    return Customer.findOneBy({ referralCode });
  }

  private async getCardIssuedReferralDetails(customerId: number): Promise<CardIssuedReferralDetailsType | null> {
    const refereeRewardTransaction = await ReferralRewardTransaction.findOneBy({
      refereeId: customerId,
      recipientType: ReferEarnRecipientEnum.REFEREE,
    });
    if (!refereeRewardTransaction) {
      return null;
    }

    const [referrer, campaign] = await Promise.all([
      Customer.findOneBy({ id: refereeRewardTransaction.referrerId }),
      ReferEarnService.getActiveCampaign(),
    ]);
    if (!referrer) {
      return null;
    }

    return {
      referrerNovioCode: referrer.code,
      campaignId: refereeRewardTransaction.campaignId || campaign?.id || null,
      refereeAmount: campaign?.refereeCash || 0,
      refereeCoin: campaign?.refereeCoins || 0,
    };
  }

  public async customerRegistrationComplete({
    customerId,
    journeyType,
    sourceType,
  }: RegistrationSuccessOptions): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.CT_CUSTOMER_REGISTRATION_COMPLETE;
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const birthDate = customer.birthDate ? DateTime.fromISO(String(customer.birthDate)) : null;
      const age = birthDate ? Math.floor(DateTime.now().diff(birthDate, 'years').years) : 'NA';
      const lenderDeeplink = customer.meta?.lenderDeeplink;
      const referrerCustomer = await this.getReferrerCustomer(customer.referrerCode);
      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: _.startCase(_.lowerCase(customer.fullName)),
        unification_variation: customer.securedCardVariation,
        credit_card_journey_type: customer.creditCardJourneyType,
        customer_details_capture_type: customer?.meta?.customerDetailsCaptureType || 'NA',
        is_eligible_for_novio_cards_section: customer.meta?.isEligibleForNovioCardsSection ?? false,
        onboarding_lender_deeplink_assignment: lenderDeeplink?.onboardingAssignment || 'NA',
        is_lender_deeplink_received_for_assignment: lenderDeeplink?.isReceivedForAssignment || 'NA',
        is_lender_reassigned_from_deeplink: lenderDeeplink?.isReAssignedFromDeepLink || 'NA',
        lender_deeplink_remark: lenderDeeplink?.remark || 'NA',
      };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            ...data,
            age,
            journeyType: journeyType || null,
            source: sourceType || null,
            ...(referrerCustomer
              ? { referrer_id: referrerCustomer.code, referrer_code: referrerCustomer.referralCode }
              : {}),
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            ...data,
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            ...(referrerCustomer ? { registration_referrer_id: referrerCustomer.code } : {}),
          },
        },
        eventName: eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handlePurchasedBrandPack({
    customerId,
    orderId,
  }: CleverTapPurchasedBrandPackDetailsPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.CT_PURCHASED_BRAND_PACK_DETAILS;
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      const valuePack = await PaymentTransaction.findOneBy({ orderId: orderId });
      const repeatPurchased = await CustomerValuePack.query()
        .where({ customerId: customer?.id, valuePackId: valuePack?.valuePackId })
        .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc')
        .first();
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            customer_id: customer?.code,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            revenue: valuePack?.meta.valuePack?.buyForAmount,
            repeat_purchase: repeatPurchased ? 'Yes' : 'No',
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSpenseWebhook(params: ClevertapSpenseWebhookPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: params.customerId });
      const mobile = await Mobile.findOneBy({ customerId: params.customerId });

      if (!params.eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      await customer?.load('customerSbmLeadDetails');

      let cardIssuedDate;
      if (
        customer.customerSbmLeadDetails?.cardIssued &&
        [
          SpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE,
          SpenseWebhookNameEnum.BANKING_MIGRATION_SC_CREATE,
        ].includes(params.webhookName)
      ) {
        cardIssuedDate = this.formatCardIssuedDate(customer.customerSbmLeadDetails?.cardIssuedDate);
      }

      let aadhaarExpiry: string | null = null;
      if (
        params.webhookData?.code === SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_VERIFY_SUCCESS &&
        params.webhookData?.type === 'success'
      ) {
        const aadhaarValidationTime = params.webhookData?.spenseCreatedAt
          ? DateTime.fromISO(params.webhookData?.spenseCreatedAt).isValid
            ? DateTime.fromISO(params.webhookData?.spenseCreatedAt).setZone('Asia/Kolkata')
            : DateTime.fromJSDate(new Date(params.webhookData?.spenseCreatedAt)).setZone('Asia/Kolkata')
          : null;
        if (aadhaarValidationTime) {
          aadhaarExpiry = aadhaarValidationTime.plus({ hours: 72 }).toISO();
        }
      }

      let currentSpends;
      const usage = customer.customerSbmLeadDetails?.creditCardUtilization;
      const threshold = customer.customerSbmLeadDetails?.creditCardThreshold;
      if (
        [
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
        ].includes(params?.webhookName) &&
        threshold &&
        (usage === 0 || usage)
      ) {
        currentSpends = Utils.calculateCardCurrentSpend(usage, threshold);
      }

      const crossSellJourneyPayload =
        customer.customerSbmLeadDetails?.homeJourneyExperience &&
        (CleverTapEventEnum.CT_JOURNEY_STARTED === params.eventName ||
          SpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE === params?.webhookName)
          ? CrossSellEventMappings[
              customer.customerSbmLeadDetails?.homeJourneyExperience as keyof typeof CrossSellEventMappings
            ]
          : {};

      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        ...(params.email || customer.email
          ? { Email: params.email || customer.email, email: params.email || customer.email }
          : {}),
        ...(cardIssuedDate ? { sbm_smt_card_issued_date: cardIssuedDate } : {}),
        ...(aadhaarExpiry ? { sbm_smt_aadhaar_expiry_basis_validation: aadhaarExpiry } : {}),
        ...(params.webhookData?.aadhaarExpiryBasisKarza
          ? { sbm_smt_aadhaar_expiry_basis_karza: params.webhookData?.aadhaarExpiryBasisKarza }
          : {}),
        ...([
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
        ].includes(params?.webhookName) &&
        (usage === 0 || usage)
          ? { sbm_credilio_current_utilization: `${usage}%` }
          : {}),
        ...([
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
        ].includes(params?.webhookName) && threshold
          ? { sbm_credilio_current_threshold: threshold }
          : {}),
        ...(currentSpends === 0 || currentSpends ? { sbm_credilio_current_spends: currentSpends } : {}),
        ...(customer.customerSbmLeadDetails?.journeyType
          ? { sbm_initiated_journey_type: customer.customerSbmLeadDetails?.journeyType }
          : {}),
        sbm_journey_type: params.journeyType || null,
        sbm_version: customer?.customerSbmLeadDetails?.sbmVersion ?? customer?.sbmVersion ?? null,
        sbm_rupay_web_link: customer?.customerSbmLeadDetails?.meta?.webResumeLink || null,
        ...(params.webhookData?.vkycEndTime ? { sbm_smt_vkyc_end_time: params.webhookData?.vkycEndTime } : {}),
        ...([
          SpenseWebhookNameEnum.BANKING_ONBOARDING_APPLICATION,
          SpenseWebhookNameEnum.BANKING_ONBOARDING_ACCOUNT,
        ].includes(params?.webhookName)
          ? { fd_application_flow: params?.webhookData?.fd_application_flow }
          : {}),
        ...(params.eventName === CleverTapEventEnum.CT_JOURNEY_STARTED
          ? {
              credit_card_journey_type: customer?.creditCardJourneyType,
              unification_variation: customer.securedCardVariation,
            }
          : {}),
        ...((params.webhookData?.webhookData as { sub_status?: string })?.sub_status
          ? { sub_status: (params.webhookData?.webhookData as { sub_status?: string })?.sub_status }
          : {}),
        ...((params.webhookData?.webhookData as { vkyc_status?: string })?.vkyc_status
          ? { vkyc_status: (params.webhookData?.webhookData as { vkyc_status?: string })?.vkyc_status }
          : {}),
      };

      const communicationMethod =
        params.eventName === CleverTapEventEnum.CT_JOURNEY_STARTED &&
        customer.customerSbmLeadDetails?.journeyType === SpenseJourneyTypeEnum.WEB
          ? {
              'MSG-sms': true,
              'MSG-email': true,
              'MSG-whatsapp': true,
            }
          : params.eventName === CleverTapEventEnum.CT_JOURNEY_STARTED
          ? { 'MSG-email': true }
          : {};

      const timestampInMillis = !params.timestamp
        ? DateTime.now().toMillis()
        : typeof params.timestamp === 'string'
        ? DateTime.fromISO(params.timestamp).toMillis()
        : params.timestamp.toMillis();
      const referrerCustomer = await this.getReferrerCustomer(customer.referrerCode);
      const referralDetails =
        params.webhookName === SpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE
          ? await this.getCardIssuedReferralDetails(customer.id)
          : null;
      const eventData = {
        timestamp: Math.floor(timestampInMillis / 1000),
        payload: {
          eventName: params.eventName,
          identity: `${customer?.code}`,
          eventData: Object.assign(
            {
              webhookName: params.webhookName,
              ...crossSellJourneyPayload,
            },
            params.isSbmVisa2Rupay ? { is_sbm_visa2rupay: params.isSbmVisa2Rupay } : {},
            params.lenderName ? { lender_name: params.lenderName } : {},
            params.webhookData,
            data,
            referrerCustomer && [CleverTapEventEnum.CT_JOURNEY_STARTED].includes(params.eventName)
              ? { referrer_id: referrerCustomer.code, referrer_code: referrerCustomer.referralCode }
              : {},
            referralDetails
              ? {
                  referrer_id: referralDetails.referrerNovioCode,
                  campaign_id: referralDetails.campaignId,
                  referee_amount: referralDetails.refereeAmount,
                  referee_coin: referralDetails.refereeCoin,
                }
              : {},
          ),
        },
      };
      const profileData = {
        timestamp: Math.floor(timestampInMillis / 1000),
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            ...data,
            ...communicationMethod,
            ...(params.webhookData?.vkyc_link ? { sbm_smt_vkyc_link: params.webhookData?.vkyc_link } : {}),
            ...([CleverTapEventEnum.CT_JOURNEY_STARTED].includes(params.eventName)
              ? { sbm_lead_web_resume_url: Utils.getSbmLeadResumeUrl(customer.customerSbmLeadDetails.credilioLeadId) }
              : {}),
            ...([SpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE].includes(params.webhookName)
              ? { ...crossSellJourneyPayload }
              : {}),
            ...(referralDetails
              ? {
                  card_issued_referrer_id: referralDetails.referrerNovioCode,
                  referral_campaign_id: referralDetails.campaignId,
                }
              : {}),
            ...(referrerCustomer && [CleverTapEventEnum.CT_JOURNEY_STARTED].includes(params.eventName)
              ? { journey_started_referrer_id: referrerCustomer.code }
              : {}),
          },
        },
        eventName: params.eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbSpenseWebhook(params: ClevertapDcbSpenseWebhookPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: params.customerId });
      const mobile = await Mobile.findOneBy({ customerId: params.customerId });

      if (!params.eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      await customer?.load('customerDcbLeadDetails');
      const customerDcbLeadDetails = customer.customerDcbLeadDetails;

      let cardIssuedDate;
      if (
        customerDcbLeadDetails?.status === DcbCustomerStatusEnum.CARD_ISSUED &&
        params.webhookName === DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE
      ) {
        cardIssuedDate = this.formatCardIssuedDate(customerDcbLeadDetails?.cardIssuedDate);
      }

      let aadhaarExpiry: string | null = null;
      if (
        params.webhookData?.code === SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_VERIFY_SUCCESS &&
        params.webhookData?.type === 'success'
      ) {
        const aadhaarValidationTime = params.webhookData?.spenseCreatedAt
          ? DateTime.fromISO(params.webhookData?.spenseCreatedAt).isValid
            ? DateTime.fromISO(params.webhookData?.spenseCreatedAt).setZone('Asia/Kolkata')
            : DateTime.fromJSDate(new Date(params.webhookData?.spenseCreatedAt)).setZone('Asia/Kolkata')
          : null;
        if (aadhaarValidationTime) {
          aadhaarExpiry = aadhaarValidationTime.plus({ hours: 72 }).toISO();
        }
      }

      const crossSellJourneyPayload =
        customer.customerDcbLeadDetails?.homeJourneyExperience &&
        (CleverTapEventEnum.CT_DCB_JOURNEY_STARTED === params.eventName ||
          DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE === params?.webhookName)
          ? CrossSellEventMappings[
              customer.customerDcbLeadDetails?.homeJourneyExperience as keyof typeof CrossSellEventMappings
            ]
          : {};

      let currentSpends;
      const usage = customerDcbLeadDetails?.creditCardUtilization;
      const threshold = customerDcbLeadDetails?.creditCardThreshold;
      if (
        [
          DcbSpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
          DcbSpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
        ].includes(params?.webhookName) &&
        threshold &&
        (usage === 0 || usage)
      ) {
        currentSpends = Utils.calculateCardCurrentSpend(usage, threshold);
      }

      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        ...(params.email || customer.email
          ? { Email: params.email || customer.email, email: params.email || customer.email }
          : {}),
        ...(cardIssuedDate ? { dcb_smt_card_issued_date: cardIssuedDate } : {}),
        ...(aadhaarExpiry ? { dcb_smt_aadhaar_expiry_basis_validation: aadhaarExpiry } : {}),
        ...(params.webhookData?.aadhaarExpiryBasisKarza
          ? { dcb_smt_aadhaar_expiry_basis_karza: params.webhookData?.aadhaarExpiryBasisKarza }
          : {}),
        ...([
          DcbSpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
          DcbSpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
        ].includes(params?.webhookName) &&
        (usage === 0 || usage)
          ? { dcb_credilio_current_utilization: `${usage}%` }
          : {}),
        ...([
          DcbSpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
          DcbSpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
        ].includes(params?.webhookName) && threshold
          ? { dcb_credilio_current_threshold: threshold }
          : {}),
        ...(currentSpends === 0 || currentSpends ? { dcb_credilio_current_spends: currentSpends } : {}),
        ...(customerDcbLeadDetails?.journeyType
          ? { dcb_initiated_journey_type: customerDcbLeadDetails?.journeyType }
          : {}),
        dcb_journey_type: params.journeyType || null,
        dcb_rupay_web_link: customerDcbLeadDetails?.meta?.webResumeLink || null,
        ...(params.webhookData?.vkycEndTime ? { dcb_smt_vkyc_end_time: params.webhookData?.vkycEndTime } : {}),
        ...([
          DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_APPLICATION,
          DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_ACCOUNT,
        ].includes(params?.webhookName)
          ? { fd_application_flow: params?.webhookData?.fd_application_flow }
          : {}),
        ...(params.eventName === CleverTapEventEnum.CT_DCB_JOURNEY_STARTED
          ? {
              credit_card_journey_type: customer?.creditCardJourneyType,
              unification_variation: customer.securedCardVariation,
              dcb_card_variant: customerDcbLeadDetails.creditCardVariant,
              dcb_fd_amount: customerDcbLeadDetails.meta?.fdAmount,
            }
          : {}),
      };

      const communicationMethod =
        params.eventName === CleverTapEventEnum.CT_DCB_JOURNEY_STARTED &&
        customerDcbLeadDetails?.journeyType === SpenseJourneyTypeEnum.WEB
          ? {
              'MSG-sms': true,
              'MSG-email': true,
              'MSG-whatsapp': true,
            }
          : params.eventName === CleverTapEventEnum.CT_DCB_JOURNEY_STARTED
          ? { 'MSG-email': true }
          : {};

      const timestampInMillis = !params.timestamp
        ? DateTime.now().toMillis()
        : typeof params.timestamp === 'string'
        ? DateTime.fromISO(params.timestamp).toMillis()
        : params.timestamp.toMillis();
      const referralDetails =
        params.webhookName === DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE
          ? await this.getCardIssuedReferralDetails(customer.id)
          : null;
      const referrerCustomer = await this.getReferrerCustomer(customer.referrerCode);

      const eventData = {
        timestamp: Math.floor(timestampInMillis / 1000),
        payload: {
          eventName: params.eventName,
          identity: `${customer?.code}`,
          eventData: Object.assign(
            {
              webhookName: params.webhookName,
              ...crossSellJourneyPayload,
            },
            params.webhookData,
            data,
            {
              ...(referrerCustomer && [CleverTapEventEnum.CT_DCB_JOURNEY_STARTED].includes(params.eventName)
                ? { referrer_id: referrerCustomer.code, referrer_code: referrerCustomer.referralCode }
                : {}),
            },
            referralDetails
              ? {
                  referrer_id: referralDetails.referrerNovioCode,
                  campaign_id: referralDetails.campaignId,
                  referee_amount: referralDetails.refereeAmount,
                  referee_coin: referralDetails.refereeCoin,
                }
              : {},
          ),
        },
      };
      const profileData = {
        timestamp: Math.floor(timestampInMillis / 1000),
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            ...data,
            ...communicationMethod,
            ...(params.webhookData?.vkyc_link ? { dcb_smt_vkyc_link: params.webhookData?.vkyc_link } : {}),
            ...(referralDetails
              ? {
                  card_issued_referrer_id: referralDetails.referrerNovioCode,
                  referral_campaign_id: referralDetails.campaignId,
                }
              : {}),
            ...([DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE].includes(params.webhookName)
              ? { ...crossSellJourneyPayload }
              : {}),
            ...(referrerCustomer && [CleverTapEventEnum.CT_DCB_JOURNEY_STARTED].includes(params.eventName)
              ? { journey_started_referrer_id: referrerCustomer.code }
              : {}),
          },
        },
        eventName: params.eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async handleIobWebhook(params: Record<string, any>): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: params.customerId });
      const mobile = await Mobile.findOneBy({ customerId: params.customerId });

      if (!params.eventName) {
        throw new Error('Event Name Not Found');
      }

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        ...(params.email || customer.email
          ? { Email: params.email || customer.email, email: params.email || customer.email }
          : {}),
      };

      const timestampInMillis = !params.timestamp
        ? DateTime.now().toMillis()
        : typeof params.timestamp === 'string'
        ? DateTime.fromISO(params.timestamp).toMillis()
        : params.timestamp.toMillis();

      const eventData = {
        timestamp: Math.floor(timestampInMillis / 1000),
        payload: {
          eventName: params.eventName,
          identity: `${customer?.code}`,
          eventData: Object.assign(
            {
              webhookName: params.webhookName,
            },
            params.webhookData,
            data,
          ),
        },
      };
      const profileData = {
        timestamp: Math.floor(timestampInMillis / 1000),
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            ...data,
          },
        },
        eventName: params.eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleButtonClicked({
    customerId,
    eventName,
    screen,
    title,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });

      if (!eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      let buttonName = null;
      if (screen === CustomerScreenEnum.FIXED_DEPOSIT_SCREEN) {
        const fixedDeposit = await FixedDepositMaster.findOneBy({ issuer: title });
        buttonName = fixedDeposit?.issuerId;
      } else if (screen === CustomerScreenEnum.PERSONAL_LOAN_SCREEN) {
        const personalLoan = await PersonalLoanMaster.findOneBy({ title });
        buttonName = personalLoan?.lenderId;
      }

      if (!buttonName) {
        throw new Error('Button Name not found');
      }

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            screen_name: screen,
            button_name: buttonName,
            Phone: mobile?.mobile,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
          },
        },
        eventName: eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleRblNovioPayload({
    mobile,
    name,
    resumeLink,
    resumeDeepLink,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const userMobile = await Mobile.findOneBy({ mobile });
      await userMobile?.load('customer');
      let customerCode = userMobile?.customer?.code;

      if (!customerCode && mobile) {
        const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile);
        customerCode = unregisteredCustomer?.code;
      }

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventName = step;

      const eventData = {
        payload: {
          eventName,
          identity: `${customerCode}`,
          eventData: {
            Phone: mobile,
            Name: _.startCase(_.lowerCase(name)),
            rbl_novio_resume_web: resumeLink,
            rbl_novio_resume_app_deeplink: resumeDeepLink,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customerCode}`,
          profileData: {
            Phone: `+91${mobile}`,
            Name: _.startCase(_.lowerCase(name)),
            rbl_novio_resume_web: resumeLink,
            rbl_novio_resume_app_deeplink: resumeDeepLink,
          },
        },
        eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleValuePackPaymentStatus({
    customerId,
    orderId,
    customerValuePackId,
  }: CleverTapValuePackStatusPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.CT_VALUE_PACK_PAYMENT_STATUS_PG;
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      let eventData;
      if (customerValuePackId) {
        const customerValuePack = await CustomerValuePack.findOneBy({ id: customerValuePackId });
        if (!customerValuePack) {
          throw new Error('Value Pack Not Found');
        }

        await customerValuePack.load('paymentTransaction');
        if (!customerValuePack.paymentTransaction) {
          throw new Error('Transaction Not Found');
        }

        const paymentStatus = AirpayService.getCustomerValuePackPaymentStatus(
          customerValuePack.transactionStatus === PaymentTransactionStatusEnum.PENDING
            ? PaymentTransactionStatusEnum.SUCCESS
            : customerValuePack.transactionStatus,
        );
        const airpayId =
          customerValuePack?.paymentTransaction?.meta?.transactionCallbackResponse?.APTRANSACTIONID?.toString();

        eventData = {
          payload: {
            eventName,
            identity: `${customer?.code}`,
            eventData: {
              Name: _.startCase(_.lowerCase(customer?.fullName)),
              Phone_number: mobile?.mobile,
              value_pack_name: customerValuePack?.valuePack?.name,
              value_pack_amount: customerValuePack?.meta?.isComplementary ? 0 : customerValuePack?.price,
              value_pack_id: customerValuePack.valuePackId,
              airpay_id: airpayId,
              transaction_id: customerValuePack.orderId,
              payment_status: paymentStatus,
            },
          },
        };
      } else if (orderId) {
        const paymentTransaction = await PaymentTransaction.findOneBy({ orderId });
        if (!paymentTransaction) {
          throw new Error('Transaction Not Found');
        }
        const paymentStatus = AirpayService.getCustomerValuePackPaymentStatus(paymentTransaction.transactionStatus);
        const airpayId = paymentTransaction.meta?.transactionCallbackResponse?.APTRANSACTIONID?.toString();
        eventData = {
          payload: {
            eventName,
            identity: `${customer?.code}`,
            eventData: {
              Name: _.startCase(_.lowerCase(customer?.fullName)),
              Phone_number: mobile?.mobile,
              value_pack_name: paymentTransaction.meta?.valuePack?.name,
              value_pack_amount: paymentTransaction.meta?.valuePack?.buyForAmount,
              value_pack_id: paymentTransaction.valuePackId,
              airpay_id: airpayId,
              transaction_id: paymentTransaction.orderId,
              payment_status: paymentStatus,
            },
          },
        };
      } else {
        throw new Error('No customer value pack id or order id found');
      }
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleRblNovioPayloadIncludesSelectedCardVariant({
    mobile,
    name,
    selectedRblCardVariant,
    resumeLink,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const userMobile = await Mobile.findOneBy({ mobile });
      await userMobile?.load('customer');
      let customerCode = userMobile?.customer?.code;

      if (!customerCode && mobile) {
        const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile);
        customerCode = unregisteredCustomer?.code;
      }

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventName = step;

      const eventData = {
        payload: {
          eventName,
          identity: `${customerCode}`,
          eventData: {
            Phone: mobile,
            Name: _.startCase(_.lowerCase(name)),
            'Card Variant': selectedRblCardVariant,
            rbl_novio_resume_link: resumeLink,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customerCode}`,
          profileData: {
            Phone: `+91${mobile}`,
            Name: _.startCase(_.lowerCase(name)),
            'Card Variant': selectedRblCardVariant,
            rbl_novio_resume_link: resumeLink,
          },
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleRblNovioPayloadIncludesOfferedCardVariantAndCreditLimit({
    mobile,
    name,
    offeredRblCardVariants,
    creditLimit,
    resumeLink,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const userMobile = await Mobile.findOneBy({ mobile });
      await userMobile?.load('customer');
      let customerCode = userMobile?.customer?.code;

      if (!customerCode && mobile) {
        const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile);
        customerCode = unregisteredCustomer?.code;
      }

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventName = step;

      const eventData = {
        payload: {
          eventName,
          identity: `${customerCode}`,
          eventData: {
            Phone: mobile,
            Name: _.startCase(_.lowerCase(name)),
            'Card Variants': offeredRblCardVariants,
            'Credit Limit': creditLimit,
            rbl_novio_resume_link: resumeLink,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customerCode}`,
          profileData: {
            Phone: `+91${mobile}`,
            Name: _.startCase(_.lowerCase(name)),
            'Card Variants': offeredRblCardVariants,
            'Credit Limit': creditLimit,
            rbl_novio_resume_link: resumeLink,
          },
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleRblNovioPayloadIncludesRecommendedCardList({
    mobile,
    name,
    recommendedCardsList,
    resumeLink,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const userMobile = await Mobile.findOneBy({ mobile });
      await userMobile?.load('customer');
      let customerCode = userMobile?.customer?.code;

      if (!customerCode && mobile) {
        const unregisteredCustomer = await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile);
        customerCode = unregisteredCustomer?.code;
      }

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventName = step;

      const eventData = {
        payload: {
          eventName,
          identity: `${customerCode}`,
          eventData: {
            Phone: mobile,
            Name: _.startCase(_.lowerCase(name)),
            'Recommended card list': recommendedCardsList,
            rbl_novio_resume_link: resumeLink,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customerCode}`,
          profileData: {
            Phone: `+91${mobile}`,
            Name: _.startCase(_.lowerCase(name)),
            'Recommended card list': recommendedCardsList,
            rbl_novio_resume_link: resumeLink,
          },
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleValuePackAssignedStatus({
    customerId,
    orderId,
    customerValuePackId,
  }: CleverTapValuePackStatusPayloadType): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.CT_VALUE_PACK_ASSIGNED_STATUS_PG;
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      let eventData;
      if (customerValuePackId) {
        const customerValuePack = await CustomerValuePack.findOneBy({ id: customerValuePackId });
        if (!customerValuePack) {
          throw new Error('Customer Value Pack Not Found');
        }
        const valuePackStatus = ValuePackService.getValuePackAssignStatus(customerValuePack.transactionStatus);
        eventData = {
          payload: {
            eventName,
            identity: `${customer?.code}`,
            eventData: {
              Name: _.startCase(_.lowerCase(customer?.fullName)),
              Phone_number: mobile?.mobile,
              value_pack_name: customerValuePack?.valuePack?.name,
              value_pack_amount: customerValuePack?.meta?.isComplementary ? 0 : customerValuePack?.price,
              value_pack_id: customerValuePack.valuePackId,
              airpay_id: customerValuePack.orderId,
              value_pack_status: valuePackStatus,
            },
          },
        };
      } else if (orderId) {
        const airpayTransaction = await PaymentTransaction.findOneBy({ orderId });
        if (!airpayTransaction) {
          throw new Error('Value Pack Transaction Not Found');
        }
        const valuePackStatus = ValuePackService.getValuePackAssignStatus(airpayTransaction.transactionStatus);
        eventData = {
          payload: {
            eventName,
            identity: `${customer?.code}`,
            eventData: {
              Name: _.startCase(_.lowerCase(customer?.fullName)),
              Phone_number: mobile?.mobile,
              value_pack_name: airpayTransaction.meta?.valuePack?.name,
              value_pack_amount: airpayTransaction.meta?.valuePack?.buyForAmount,
              value_pack_id: airpayTransaction.valuePackId,
              airpay_id: airpayTransaction.orderId,
              value_pack_status: valuePackStatus,
            },
          },
        };
      } else {
        throw new Error('No customer value pack id or order id found');
      }
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: eventName,
      };
      return {
        eventData,
        profileData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleTodoActionClick({
    customerLeadId,
    customerId,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });

      if (!customerLeadId) {
        throw new Error('Customer Lead not found');
      }

      const customerCode = customer?.code;
      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const fetchLeadDetailsApiService = new FetchCustomerLeadDetails();
      const creditCardApplicationListApiResponse = await fetchLeadDetailsApiService.call({ leadId: customerLeadId });
      const lenderId = creditCardApplicationListApiResponse?.response?.data?.lenderId;

      const eventName = step;

      const eventData = {
        payload: {
          eventName,
          identity: `${customerCode}`,
          eventData: {
            Phone: mobile?.mobile,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            sectionName: DashboardSectionEnum.TODO_ACTION,
            step,
            lenderName: lenderId as LenderEnum,
            screenName: CustomerScreenEnum.CUSTOMER_DASHBOARD,
            buttonName: 'TODO_ACTION',
            leadId: customerLeadId,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customerCode}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            sectionName: DashboardSectionEnum.TODO_ACTION,
            step,
            lenderName: lenderId as LenderEnum,
            screenName: CustomerScreenEnum.CUSTOMER_DASHBOARD,
            buttonName: 'TODO_ACTION',
            leadId: customerLeadId,
          },
        },
        eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleEmailCapture({
    email,
    step,
    customerId,
    journeyType,
  }: EmailCapturePayloadType & { step: CleverTapEventEnum }): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });

      const eventName = step;

      if (!eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        ...(email ? { Email: email, email: email, email_id: email } : {}),
        ...(journeyType ? { sbm_initiated_journey_type: journeyType, sbm_journey_type: journeyType } : {}),
      };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            ...data,
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbSpenseEmailCapture({
    email,
    step,
    customerId,
    journeyType,
  }: EmailCapturePayloadType & { step: CleverTapEventEnum }): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });

      const eventName = step;

      if (!eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        ...(email ? { Email: email, email: email, email_id: email } : {}),
        ...(journeyType ? { dcb_initiated_journey_type: journeyType, dcb_journey_type: journeyType } : {}),
      };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            ...data,
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleAppLogin({ customerId }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const eventName = CleverTapEventEnum.APP_LOGIN;
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOliveUpiWebhook({
    customerId,
    step,
    webhookName,
  }: {
    customerId: number;
    step: CleverTapEventEnum;
    webhookName: OliveUpiWebhookLogTransactionTypeEnum;
  }): Promise<CleverTapQueuePayload> {
    try {
      const eventName = step;
      const [customer, mobile] = await Promise.all([
        Customer.findOneBy({ id: customerId }),
        Mobile.findOneBy({ customerId }),
      ]);
      if (!customer || !mobile) {
        throw new Error('Customer not found');
      }

      const identity = customer.code;
      const eventData = {
        payload: {
          eventName,
          identity,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            webhookName,
          },
        },
      };

      const profileData = {
        payload: {
          identity,
          profileData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            webhookName,
          },
        },
        eventName,
      };
      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleAccountCreationSuccess({ customerId }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const eventName = CleverTapEventEnum.CT_ACCOUNT_CREATION_SUCCESS;
      await customer.load('customerSbmLeadDetails');

      const cardIssuedDate = this.formatCardIssuedDate(customer.customerSbmLeadDetails?.cardIssuedDate);

      const identity = customer.code;
      const profileData = {
        payload: {
          identity,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            sbm_smt_card_issued_date: cardIssuedDate,
          },
        },
        eventName: eventName,
      };

      const eventData = {
        payload: {
          eventName,
          identity,
          eventData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            sbm_smt_card_issued_date: cardIssuedDate,
          },
        },
      };
      return { profileData, eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleBureauUpdate({ customerId }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.find(customerId);
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const bureauReport = await BureauReportService.getByCustomerId(customer.id);

      let profilePayload = {
        bureau_on_time_payment: 'NA',
        bureau_credit_utilization: 'NA',
        bureau_credit_age: 'NA',
        bureau_total_accounts: 'NA',
        bureau_credit_enquiries: 'NA',
        bureau_last_updated_date: 'NA',
        bureau_rating: bureauReport?.type === BureauReportTypeEnum.NTC ? BureauRatingEnum.NEW_TO_CREDIT : 'NA',
        bureau_score: 'NA',
        bureau_cc_count: 0,
        bureau_loan_count: 0,
        bureau_cc_accounts: { $add: [] },
        bureau_loan_accounts_types: { $add: [] },
      };
      if (bureauReport?.report) {
        const onTimePayment = BureauReportService.getOnTimePaymentPercent(bureauReport.report);
        const creditUtilization = BureauReportService.calculateCreditCardUtilizationPercent(bureauReport.report);
        const creditAge = BureauReportService.getCreditAge(bureauReport.report);
        const totalAccounts = BureauReportService.getAccountCount(bureauReport.report);
        const creditEnquiries = BureauReportService.getCreditEnquires(bureauReport.report, 30);
        const { ccCount, loanCount, ccAccounts, loanAccountTypes } = BureauReportService.getBureauAccountsData(
          bureauReport.report,
        );
        profilePayload = Object.assign(profilePayload, {
          bureau_on_time_payment: onTimePayment.value,
          bureau_credit_utilization: creditUtilization.value,
          bureau_credit_age: creditAge.value,
          bureau_total_accounts: totalAccounts.value,
          bureau_credit_enquiries: creditEnquiries.value,
          bureau_last_updated_date: bureauReport.report.lastUpdatedDate,
          bureau_rating: bureauReport.report?.rating,
          bureau_score: bureauReport.report?.score,
          bureau_cc_count: ccCount,
          bureau_loan_count: loanCount,
          bureau_cc_accounts: ccAccounts.length > 0 ? { $add: ccAccounts } : { $add: [] },
          bureau_loan_accounts_types: loanAccountTypes.length > 0 ? { $add: loanAccountTypes } : { $add: [] },
        });
      }

      const eventName = CleverTapEventEnum.CT_BUREAU_UPDATE;

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            ...profilePayload,
          },
        },
        eventName: eventName,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmWelcomeOffers({ customerId, step }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const sbmCustomerWelcomeOffer = await SbmCustomerWelcomeOffer.findOneBy({ customerId: customer.id });
      if (!sbmCustomerWelcomeOffer) {
        throw new Error('Customer SBM welcome offer not found');
      }

      const eventName = step;
      const partnerName = SbmCustomerWelcomeOfferService.getOfferPartnerName(sbmCustomerWelcomeOffer.offer);

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
          },
        },
        eventName,
      };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            offer_number: sbmCustomerWelcomeOffer.offer || null,
            partner_name: partnerName,
            offer_code: sbmCustomerWelcomeOffer.promoCode || null,
          },
        },
      };

      return {
        profileData,
        eventData,
      };
    } catch (error) {
      throw error;
    }
  }

  private formatCardIssuedDate(date: DateTime | string | undefined): string | null {
    return date
      ? typeof date === 'string'
        ? DateTime.fromISO(date).toISODate()
        : DateTime.fromMillis(date.valueOf()).toISODate()
      : null;
  }

  public async handleSbmWelcomeOfferPageVisited({
    customerId,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const eventName = step;

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
          },
        },
        eventName,
      };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
          },
        },
      };

      return {
        profileData,
        eventData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmCustomerUserPropertyMigration({
    customerId,
    step,
    mobile,
    name,
    journeyType,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            Phone: `+91${mobile}`,
            Name: _.startCase(_.lowerCase(name)),
            first_name: _.startCase(_.lowerCase(name || '')),
            last_name: _.startCase(_.lowerCase(name || '')),
            ...(journeyType ? { sbm_initiated_journey_type: journeyType } : {}),
          },
        },
        eventName: step,
      };

      return {
        profileData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmCustomerLeadSource({
    customerId,
    step,
    sourceType,
    organizationName,
    channelName,
    assignedAdvisor,
    email,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const emailAddress = email || customer.email;

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            sourceType,
            organizationName,
            channelName,
            AssignedAdvisor: assignedAdvisor,
            ...(emailAddress ? { Email: emailAddress, email: emailAddress } : {}),
          },
        },
        eventName: step,
      };

      return {
        profileData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbSpenseCustomerLeadSource({
    customerId,
    step,
    sourceType,
    organizationName,
    channelName,
    assignedAdvisor,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            sourceType,
            organizationName,
            channelName,
            AssignedAdvisor: assignedAdvisor,
          },
        },
        eventName: step,
      };

      return {
        profileData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleYesBankCustomerLeadSource({
    customerId,
    step,
    sourceType,
    organizationName,
    channelName,
    assignedAdvisor,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            sourceType,
            organizationName,
            channelName,
            AssignedAdvisor: assignedAdvisor,
          },
        },
        eventName: step,
      };

      return {
        profileData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleIobCustomerLeadSource({
    customerId,
    step,
    sourceType,
    organizationName,
    channelName,
    assignedAdvisor,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            sourceType,
            organizationName,
            channelName,
            AssignedAdvisor: assignedAdvisor,
          },
        },
        eventName: step,
      };

      return {
        profileData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmCustomerEmail(params: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: params.customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            email: params.email,
            Email: params.email,
            'MSG-email': true,
          },
        },
        eventName: params.step,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmSmtCardClosureWithDrawal({
    step,
    customerId,
    cardClosureInitiatedAt,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    const eventName = step;
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            card_closure_initiated_at: cardClosureInitiatedAt,
          },
        },
      };

      return {
        eventData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmCustomeUtmProperty({
    customerId,
    step,
    utmCampaign,
    utmSource,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            utm_campaign: utmCampaign,
            utm_source: utmSource,
          },
        },
        eventName: step,
      };
      return {
        profileData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmCustomerTransactionUpdate({
    customerId,
    step,
    customerSbmTransactionLedgerId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            Phone: `+91${mobile.mobile}`,
          },
        },
        eventName: step,
      };

      const customerSbmTransactionLedger = await CustomerSbmTransactionLedger.find(customerSbmTransactionLedgerId);

      const spendDetails = await CustomerSpenseService.getCustomerSbmSpends(customer.id);
      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            type: customerSbmTransactionLedger?.type,
            subType: customerSbmTransactionLedger?.subType,
            utilizationReceived: customerSbmTransactionLedger?.utilizationReceived,
            threshold: customerSbmTransactionLedger?.threshold,
            transactionValue: customerSbmTransactionLedger?.transactionValue,
            totalUtilized: customerSbmTransactionLedger?.totalUtilized,
            totalUtilization: customerSbmTransactionLedger?.totalUtilization,
            availableLimit: customerSbmTransactionLedger?.availableLimit,
            sbm_t_month_spends: spendDetails.currentMonthSpends,
            'sbm_t-1_month_spends': spendDetails.lastMonthSpends,
            'sbm_t-2_month_spends': spendDetails.monthBeforeLastSpends,
            sbm_last_3_month_spends: spendDetails.lastThreeMonthSpends,
            sbm_last_6_month_spends: spendDetails.lastSixMonthSpends,
            sbm_last_12_month_spends: spendDetails.lastTwelveMonthSpends,
          },
        },
      };

      return {
        profileData,
        eventData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleCustomerOnboardingJourney({
    step,
    screenName,
    customerId,
    customerDetailsCaptureType,
    onboardingJourneyType,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });

      const eventName = step;

      if (!eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName, onboardingJourneyType };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer.code}`,
          eventData: {
            ...data,
            phone_number: mobile.mobile,
            screen_name: screenName,
            customer_name: customer.fullName,
            ...(customerDetailsCaptureType ? { customer_details_capture_type: customerDetailsCaptureType } : {}),
          },
          customerId,
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        customerId,
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOnboardingPiScreenValidation({
    step,
    customerId,
    panValidationStatus,
    failedReason,
    pan,
    dob,
    name,
    retryCount,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });

      const eventName = step;

      if (!eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: name || customer.fullName,
      };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer.code}`,
          eventData: {
            ...data,
            Phone: `+91${mobile.mobile}`,
            screen_name: 'onboarding_pi_screen',
            status: panValidationStatus,
            ...(failedReason ? { failed_reason: failedReason } : {}),
            ...(pan ? { PAN: pan } : {}),
            ...(dob ? { DOB: dob } : {}),
            Name: name || customer.fullName,
            retry_count: retryCount || 0,
          },
          customerId,
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        customerId,
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNsPiValidation({
    step,
    customerId,
    panValidationStatus,
    failedReason,
    pan,
    dob,
    name,
    retryCount,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });

      const eventName = step;

      if (!eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: name || customer.fullName,
      };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer.code}`,
          eventData: {
            ...data,
            Phone: `+91${mobile.mobile}`,
            screen_name: 'Personal Info Validation',
            status: panValidationStatus,
            ...(failedReason ? { failed_reason: failedReason } : {}),
            ...(pan ? { PAN: pan } : {}),
            ...(dob ? { DOB: dob } : {}),
            Name: name || customer.fullName,
            retry_count: retryCount || 0,
          },
          customerId,
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        customerId,
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsBalance({
    novioCoinsBalance,
    novioNormalCoinsBalance,
    novioPromotionalCoinsBalance,
    novioPromotionalCoinsHold,
    novioNormalCoinsHold,
    novioNormalCoinsSpentTillDate,
    novioPromotionalCoinsSpentTillDate,
    promotionCoinsReceivedDate,
    customerId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });

      const eventName = CleverTapEventEnum.CT_NOVIO_COINS_BALANCE;
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        total_novio_coins_balance: novioCoinsBalance,
        novio_normal_coins_balance: novioNormalCoinsBalance,
        novio_normal_coins_hold: novioNormalCoinsHold,
        novio_promo_coins_hold: novioPromotionalCoinsHold,
        novio_promo_coins_balance: novioPromotionalCoinsBalance,
        novio_normal_coins_redeemed_till_date: novioNormalCoinsSpentTillDate,
        novio_promo_coins_redeemed_till_date: novioPromotionalCoinsSpentTillDate,
        promotional_coins_received_date: promotionCoinsReceivedDate,
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsPaymentInitiate({
    amountPaid,
    novioCoinsRedeemed,
    voucherValue,
    discount,
    brandName,
    customerId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_INITIATED;

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName };
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            amount_to_be_paid: amountPaid,
            novio_coins_to_redeem: novioCoinsRedeemed,
            voucher_value: voucherValue,
            discount,
            brand_name: brandName,
            ...data,
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsPaymentStatus({
    paymentStatus,
    transactionStatus,
    transactionPaymentStatus,
    amountPaid,
    novioCoinsRedeemed,
    voucherValue,
    discount,
    brandName,
    customerId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_COINS_PAYMENT_STATUS;

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName };
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            amount_to_be_paid: amountPaid,
            novio_coins_redeemed: novioCoinsRedeemed,
            voucher_value: voucherValue,
            discount,
            brand_name: brandName,
            payment_status: paymentStatus,
            transaction_status: transactionStatus,
            transaction_payment_status: transactionPaymentStatus,
            ...data,
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsRedeemed({
    brandName,
    voucherValue,
    discount,
    amountPaid,
    novioCoinsRedeemed,
    novioCoinsAvailableBalance,
    customerId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_COINS_REDEEMED;

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName };

      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            amount_paid: amountPaid,
            novio_coins_redeemed: novioCoinsRedeemed,
            voucher_value: voucherValue,
            discount,
            brand_name: brandName,
            novio_coins_available_balance: novioCoinsAvailableBalance,
            ...data,
          },
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsEligibleStatus({
    customerId,
    novioCoinsEligibleStatus,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_COINS_ELIGIBLE_STATUS;
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        novio_coins_eligible_status: novioCoinsEligibleStatus,
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsPromotionalExpiration({
    customerId,
    novioCoinsPromotionalExpirationCount,
    novioCoinsPromotionalExpirationDate,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_COINS_PROMOTIONAL_EXPIRATION;
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        novio_coins_promotional_expiration_date: novioCoinsPromotionalExpirationDate,
        novio_coins_promotional_expiration_count: novioCoinsPromotionalExpirationCount,
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsTotalExpired({
    customerId,
    novioCoinsTotalExpired,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_COINS_TOTAL_EXPIRED;
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = {
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        novio_coins_total_expired: novioCoinsTotalExpired,
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioScorePaymentSuccess({
    customerId,
    creditScore,
    planType,
    amount,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_SUCCESS;

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName };
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            credit_score: creditScore,
            plan_type: planType,
            ...data,
            amount,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNsPaymentFailed({
    customerId,
    creditScore,
    planType,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_SCORE_PAYMENT_FAILED;

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName };
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            credit_score: creditScore,
            plan_type: planType,
            ...data,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNsBureauRefresh({
    customerId,
    updateDate,
    updatedScore,
    scoreChange,
    scoreChangeIncrease,
    accountsWithAdverseRemarks,
    overdue,
    latePayment,
    creditUsage,
    creditEnquiries,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_SCORE_BUREAU_REFRESH;

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName };
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            update_date: updateDate,
            updated_score: updatedScore,
            score_change: scoreChange,
            score_change_increase: scoreChangeIncrease,
            accounts_with_adverse_remarks: accountsWithAdverseRemarks,
            overdue,
            late_payment: latePayment,
            credit_usage: creditUsage,
            credit_enquiries: creditEnquiries,
            ...data,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNsPlanPurchaseSuccess({
    customerId,
    newPlan,
    oldPlan,
    updateDate,
    planExpired,
    planId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.CT_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS;

      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = { Phone: `+91${mobile.mobile}`, Name: customer.fullName };
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            new_plan: newPlan,
            old_plan: oldPlan,
            update_date: updateDate,
            plan_expired: planExpired ? 'Yes' : '',
            plan_id: planId,
            ...data,
            // autopay: autopay,
            // frequency: frequency,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleRewardsSystemLimitReached({
    customerId,
    level,
    timeframe,
    valueBreached,
    voucherId,
    voucherName,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      const eventName = CleverTapEventEnum.SYSTEM_LIMIT_REACHED;
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const eventData = {
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            level,
            timeframe,
            value_breached: valueBreached,
            voucher_id: voucherId,
            voucher_name: voucherName,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleEligibilityStatus({
    step,
    status,
    customerId,
    deeplinkType,
    yesEligible,
    sbmEligible,
    appliedForYesBank,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            status,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            deeplink_type: deeplinkType,
            yes_eligible: yesEligible,
            sbm_eligible: sbmEligible,
            dcb_eligible: customer.showDcb,
            applied_for_yes_bank: appliedForYesBank,
          },
        },
        eventName: step,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleYesNovioApplicationStatus({
    step,
    customerId,
    techStatus,
    subStatus,
    cardName,
    lenderName,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            status: techStatus,
            sub_status: subStatus,
            lender_name: lenderName,
            card_name: cardName,
            phone: mobile.mobile,
            name: customer.fullName,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmLeadWebResumeUrl({
    step,
    customerId,
    sbmLeadWebResumeUrl,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const profileData = {
        payload: {
          identity: customer.code,
          profileData: {
            sbm_lead_web_resume_url: sbmLeadWebResumeUrl,
          },
        },
        eventName: step,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbLeadWebResumeUrl({
    step,
    customerId,
    dcbLeadWebResumeUrl,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const profileData = {
        payload: {
          identity: customer.code,
          profileData: {
            dcb_lead_web_resume_url: dcbLeadWebResumeUrl,
          },
        },
        eventName: step,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOrganizationAttributionProfileData({
    customerId,
    step,
    channelName,
    organizationName,
    sourceType,
    assignedAdvisor,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = {
        organizationName,
        channelName,
        sourceType,
        AssignedAdvisor: assignedAdvisor,
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName: step,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOrganizationAttributionReassignment({
    customerId,
    step,
    channelName,
    organizationName,
    sourceType,
    assignedAdvisor,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const data = {
        organizationName,
        channelName,
        sourceType,
        AssignedAdvisor: assignedAdvisor,
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName: step,
      };

      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: data,
        },
      };

      return { profileData, eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbCardVariantUpdate({
    customerId,
    step,
    dcbCardVariant,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        dcb_card_variant: dcbCardVariant,
      };

      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: data,
        },
      };
      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: data,
        },
        eventName: step,
      };

      return { profileData, eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOliveUpiEvent({
    step,
    customerId,
    eventName,
    oliveUpiEventData,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: eventName || step,
          identity: `${customer?.code}`,
          eventData: {
            ...oliveUpiEventData,
          },
        },
      };

      let profileData;
      if (oliveUpiEventData && typeof oliveUpiEventData.upi_status === 'string') {
        profileData = {
          payload: {
            identity: `${customer?.code}`,
            profileData: { upi_status: oliveUpiEventData.upi_status },
          },
          eventName: eventName || step,
        };
      }

      return profileData ? { eventData, profileData } : { eventData };
    } catch (error) {
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private flattenObject(obj: Record<string, any>, prefix = '', result: Record<string, any> = {}): Record<string, any> {
    for (const key in obj) {
      const value = obj[key];
      const newKey = prefix ? `${prefix}_${key}` : key;

      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        // Recursively flatten nested objects
        this.flattenObject(value, newKey, result);
      } else if (Array.isArray(value)) {
        // Convert arrays to JSON strings to avoid CleverTap nested object errors
        result[newKey] = JSON.stringify(value);
      } else {
        // Assign primitive values as-is
        result[newKey] = value;
      }
    }
    return result;
  }

  public async handleOnArrivalWebhook({
    customerId,
    eventName,
    onArrivalWebhookData,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const resolvedEventName = eventName ?? '';

      // Flatten nested objects to prevent CleverTap upload errors
      const flattenedWebhookData = onArrivalWebhookData ? this.flattenObject(onArrivalWebhookData) : {};

      const eventData = {
        payload: {
          eventName: resolvedEventName,
          identity: `${customer?.code}`,
          eventData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
            ...flattenedWebhookData,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            Phone: `+91${mobile?.mobile}`,
            Name: _.startCase(_.lowerCase(customer?.fullName)),
            first_name: _.startCase(_.lowerCase(customer?.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer?.lastName || '')),
          },
        },
        eventName: resolvedEventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleAirpayChargeBack({
    customerId,
    orderId,
    productType,
    amountPaid,
    transactionStatus,
    transactionPaymentStatus,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventName = CleverTapEventEnum.AIRPAY_CHARGEBACK;
      const eventData = {
        payload: {
          eventName,
          identity: `${customer.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            first_name: _.startCase(_.lowerCase(customer.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer.lastName || '')),
            order_id: orderId,
            product_type: productType,
            refund_amount: amountPaid,
            transaction_status: transactionStatus,
            refund_status: transactionPaymentStatus,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            first_name: _.startCase(_.lowerCase(customer.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer.lastName || '')),
          },
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handlePayuChargeBack({
    customerId,
    orderId,
    productType,
    amountPaid,
    transactionStatus,
    transactionPaymentStatus,
    response,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventName = CleverTapEventEnum.PAYU_CHARGEBACK;
      const eventData = {
        payload: {
          eventName,
          identity: `${customer.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            first_name: _.startCase(_.lowerCase(customer.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer.lastName || '')),
            order_id: orderId,
            product_type: productType,
            refund_amount: amountPaid,
            transaction_status: transactionStatus,
            refund_status: transactionPaymentStatus,
            cb_type: response?.cbType,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer.code}`,
          profileData: {
            Phone: `+91${mobile.mobile}`,
            Name: _.startCase(_.lowerCase(customer.fullName)),
            first_name: _.startCase(_.lowerCase(customer.firstName || '')),
            last_name: _.startCase(_.lowerCase(customer.lastName || '')),
          },
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleCustomerUpiRegistered({ customerId }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const profileData = {
      payload: {
        identity: `${customer.code}`,
        profileData: {
          is_upi_active: true,
          upi_status: customer.upiStatus,
        },
      },
      eventName: CleverTapEventEnum.CUSTOMER_UPI_REGISTERED,
    };

    const eventData = {
      payload: {
        eventName: CleverTapEventEnum.CUSTOMER_UPI_REGISTERED,
        identity: `${customer.code}`,
        eventData: {
          is_upi_active: true,
          upi_status: customer.upiStatus,
        },
      },
    };

    return { profileData, eventData };
  }

  public async handleYesJourneyStart({ customerId }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const referrerCustomer = await this.getReferrerCustomer(customer.referrerCode);
    if (!referrerCustomer) {
      return {};
    }

    const profileData = {
      payload: {
        identity: `${customer.code}`,
        profileData: {
          journey_started_referrer_id: referrerCustomer.code,
        },
      },
      eventName: CleverTapEventEnum.YES_JOURNEY_START,
    };

    const eventData = {
      payload: {
        eventName: CleverTapEventEnum.YES_JOURNEY_START,
        identity: `${customer.code}`,
        eventData: {
          referrer_id: referrerCustomer.code,
        },
      },
    };

    return { profileData, eventData };
  }

  public async handleRefereeSuccess({ customerId }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const referralDetails = await this.getCardIssuedReferralDetails(customer.id);
    if (!referralDetails) {
      return {};
    }

    const profileData = {
      payload: {
        identity: `${customer.code}`,
        profileData: {
          card_issued_referrer_id: referralDetails.referrerNovioCode,
          referral_campaign_id: referralDetails.campaignId,
        },
      },
      eventName: CleverTapEventEnum.REFEREE_SUCCESS,
    };

    const eventData = {
      payload: {
        eventName: CleverTapEventEnum.REFEREE_SUCCESS,
        identity: `${customer.code}`,
        eventData: {
          referrer_id: referralDetails.referrerNovioCode,
          campaign_id: referralDetails.campaignId,
          referee_amount: referralDetails.refereeAmount,
          referee_coin: referralDetails.refereeCoin,
        },
      },
    };

    return { profileData, eventData };
  }

  public async handleReferralSuccess({
    customerId,
    refereeId,
    referralNumber,
    campaignId,
    referralAmount,
    referralCoin,
    totalReferralNumber,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const eventData = {
      payload: {
        eventName: CleverTapEventEnum.REFERRAL_SUCCESS,
        identity: `${customer.code}`,
        eventData: {
          referee_id: refereeId,
          referral_number: referralNumber,
          campaign_id: campaignId,
          total_referral_number: totalReferralNumber,
          referral_amount: referralAmount,
          referral_coin: referralCoin,
        },
      },
    };

    return { eventData };
  }

  public async handleTravelPromoCoinsEligibilityCheck({
    customerId,
    isEligible,
    ineligibilityReason,
    existingBalance,
    cardId,
    userId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const eventData = {
      payload: {
        eventName: CleverTapEventEnum.TRAVEL_PROMO_COINS_ELIGIBILITY_CHECK,
        identity: `${customer.code}`,
        eventData: {
          is_eligible: isEligible,
          ineligibility_reason: ineligibilityReason,
          existing_balance: existingBalance,
          card_id: cardId,
          user_id: userId,
        },
      },
    };

    return { eventData };
  }

  public async handleTravelPromoCoinsCredited({
    customerId,
    coinsStatus,
    creditDate,
    expiryDate,
    source,
    creditStatus,
    failedReason,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const eventData = {
      payload: {
        eventName: CleverTapEventEnum.TRAVEL_PROMO_COINS_CREDITED,
        identity: `${customer.code}`,
        eventData: {
          coins_status: coinsStatus,
          credit_date: creditDate,
          expiry_date: expiryDate,
          source,
          status: creditStatus,
          failed_reason: failedReason,
        },
      },
    };

    return { eventData };
  }

  public async handleVisa2RupayOutstandingApi({
    customerId,
    response,
    step,
    isVisaCustomer,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            ...response,
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            isVisaCustomer,
          },
        },
        eventName: step,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleVisa2RupayJourneyStarted({
    customerId,
    journeyType,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            credit_card_journey_type: NovioLenderEnum.SBM,
            customer_id: customer?.code,
            sbm_journey_type: journeyType,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleMonthlyRefereePaymentDisbursed({
    customerId,
    totalRefereeCoinEarned,
    totalRefereeAmountEarned,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            total_referee_coin_earned: totalRefereeCoinEarned,
            total_referee_amount_earned: totalRefereeAmountEarned,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleMonthlyReferralPaymentDisbursed({
    customerId,
    totalReferralAmountEarned,
    totalReferralCoinEarned,
    totalReferralCount,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            total_referral_amount_earned: totalReferralAmountEarned,
            total_referral_coin_earned: totalReferralCoinEarned,
            total_referral_count: totalReferralCount,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleUpiApiWebhook({
    customerId,
    eventName,
    upiWebhookData,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: eventName || 'UPI_API_WEBHOOK_EVENT',
          identity: `${customer?.code}`,
          eventData: {
            ...upiWebhookData,
          },
        },
      };

      const webhookData = upiWebhookData as Record<string, unknown>;
      let profileFields: Record<string, unknown> = {};

      if (webhookData?.upi_status) {
        profileFields.upi_status = webhookData.upi_status;
      }

      if (webhookData?.is_novio_card_txn) {
        profileFields.novio_card_status = NovioCardUpiStatusEnum.TRANSACTED;
      } else if (webhookData?.is_novio_card_linked) {
        profileFields.novio_card_status = NovioCardUpiStatusEnum.ADDED;
      }
      if (eventName === UpiWebhookEventQueueEventEnum.UPI_API_ACCOUNT_LINKED) {
        const customerUpiAccount = await CustomerUpiAccount.query()
          .where(CustomerUpiAccount.columnName('customerId'), `${customerId}`)
          .orderBy(CustomerUpiAccount.columnName('updatedAt'), 'desc')
          .first();
        if (customerUpiAccount) {
          const upiAccountType =
            customerUpiAccount.type === CustomerUpiAccountTypeEnum.CREDIT
              ? { upi_credit_account_vpa: true }
              : customerUpiAccount.type === CustomerUpiAccountTypeEnum.BANK_ACCOUNT
              ? { upi_bank_account_vpa: true }
              : {};
          profileFields = Object.assign({}, profileFields, upiAccountType);
        }
      }

      if (Object.keys(profileFields).length > 0) {
        const profileData = {
          payload: {
            identity: `${customer?.code}`,
            profileData: profileFields,
          },
          eventName: eventName ?? '',
        };
        return { eventData, profileData };
      }

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleLeadExpired({
    customerId,
    lenderName,
    customerLeadId,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: CleverTapEventEnum.LEAD_EXPIRED,
          identity: `${customer?.code}`,
          eventData: {
            lender_name: lenderName,
            customer_lead_id: customerLeadId,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleIobApiEvent({
    customerId,
    eventName,
    cardName,
    fdAmount,
    screenName,
    apiStatus,
    failedReason,
    rejectReason,
    retryCount,
    customerType,
    lastApiCalled,
    nextApiToCall,
    iobJourneyType,
    creditCardJourneyType,
    vkycStatus,
    description,
    creditLimit,
    journeyType,
    paymentFlow,
    errorReason,
    email,
    timestamp,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      if (!eventName) {
        throw new Error('Event Name Not Found');
      }

      const timestampInMillis = !timestamp
        ? DateTime.now().toMillis()
        : typeof timestamp === 'string'
        ? DateTime.fromISO(timestamp).toMillis()
        : timestamp.toMillis();

      let referralEventData = {};
      let referralProfileData = {};
      if (customerId) {
        try {
          const referralDetails = await this.getCardIssuedReferralDetails(customerId);
          if (referralDetails) {
            referralEventData = {
              referrer_id: referralDetails.referrerNovioCode,
              campaign_id: referralDetails.campaignId,
              referee_amount: referralDetails.refereeAmount,
              referee_coin: referralDetails.refereeCoin,
            };
            referralProfileData = {
              card_issued_referrer_id: referralDetails.referrerNovioCode,
              referral_campaign_id: referralDetails.campaignId,
            };
          }
        } catch {
          // Silently fail referral lookup
        }
      }

      const eventData = {
        timestamp: Math.floor(timestampInMillis / 1000),
        payload: {
          eventName,
          identity: `${customer?.code}`,
          eventData: {
            lender_name: 'IOB novio',
            card_name: cardName,
            ...(apiStatus ? { status: apiStatus } : {}),
            ...(screenName ? { screen_name: screenName } : {}),
            ...(fdAmount ? { amount_selected: fdAmount } : {}),
            ...(failedReason ? { failed_reason: failedReason } : {}),
            ...(rejectReason ? { reject_reason: rejectReason } : {}),
            ...(retryCount !== undefined ? { retry_count: retryCount } : {}),
            ...(customerType ? { customer_type: customerType } : {}),
            ...(lastApiCalled ? { last_api_called: lastApiCalled } : {}),
            ...(nextApiToCall ? { next_api_to_call: nextApiToCall } : {}),
            ...(iobJourneyType ? { iob_journey_type: iobJourneyType } : {}),
            ...(creditCardJourneyType ? { credit_card_journey_type: creditCardJourneyType } : {}),
            ...(vkycStatus ? { vkyc_status: vkycStatus } : {}),
            ...(description ? { description } : {}),
            ...(creditLimit !== undefined ? { credit_limit: creditLimit } : {}),
            ...referralEventData,
            ...(paymentFlow ? { payment_flow: paymentFlow } : {}),
            ...(errorReason ? { error_reason: errorReason } : {}),
            ...(email ? { Email: email, email: email } : {}),
          },
        },
      };

      const profileData = {
        payload: {
          identity: `${customer?.code}`,
          profileData: {
            iob_journey_type: journeyType,
            ...referralProfileData,
            email: email ?? '',
            Email: email ?? '',
          },
        },
        eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleUserRetentionSuccess({
    customerId,
    description,
    srNumber,
    lenderName,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: CleverTapEventEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS,
          identity: `${customer?.code}`,
          eventData: {
            description: description || '',
            sr_no: srNumber || '',
            lender_name: lenderName || '',
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSpendVoucherAssigned({
    customerId,
    voucherId,
    voucherTitle,
    voucherType,
    voucherBenefit,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: CleverTapEventEnum.CT_SPEND_VOUCHER_ASSIGNED,
          identity: `${customer.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            voucher_id: voucherId,
            voucher_title: voucherTitle,
            voucher_type: voucherType,
            voucher_benefit: voucherBenefit,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSpendVoucherClaimed({
    customerId,
    voucherId,
    voucherTitle,
    voucherType,
    voucherBenefit,
    benefitCode,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: CleverTapEventEnum.CT_SPEND_VOUCHER_CLAIMED,
          identity: `${customer.code}`,
          eventData: {
            Phone: `+91${mobile.mobile}`,
            voucher_id: voucherId,
            voucher_title: voucherTitle,
            voucher_type: voucherType,
            voucher_benefit: voucherBenefit,
            benefit_code: benefitCode,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleYesSimBindingSuccess({ customerId }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: CleverTapEventEnum.YES_SIM_BINDING_SUCCESS,
          identity: `${customer.code}`,
          eventData: {
            phone: mobile.mobile,
            name: customer.fullName,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleYesBankingCreditCardActivateVirtualSuccess({
    customerId,
    cardName,
    step,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData = {
        payload: {
          eventName: step,
          identity: `${customer.code}`,
          eventData: {
            phone: mobile.mobile,
            name: customer.fullName,
            card_name: cardName,
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmHeadlessEvent({
    customerId,
    step,
    eventData,
  }: CleverTapQueueOptions): Promise<CleverTapQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventDataPayload = {
        payload: {
          eventName: step,
          identity: `${customer?.code}`,
          eventData: {
            customer_id: customer?.code,
            ...(eventData as Record<string, unknown>),
          },
        },
      };

      return { eventData: eventDataPayload };
    } catch (error) {
      throw error;
    }
  }
}

export default new CleverTapService();
