import { MixPanelEventsEnum } from './contract/enums';
import {
  CustomerUpiAccountTypeEnum,
  NovioCardUpiStatusEnum,
  UpiWebhookEventQueueEventEnum,
} from 'Contracts/enums/OliveUpi';
import TriggerEvent from './TriggerEvent';
import MixPanelRequestResponseLog, { MixPanelEventTypeEnum } from 'App/Models/MixPanelRequestResponseLog';
import _ from 'lodash';
import CustomerService from 'App/Services/CustomerService';
import UnregisteredCustomerService from 'App/Services/UnregisteredCustomerService';
import { DateTime } from 'luxon';
import { CrossSellEventMappings } from '../../../contracts/enums/ScreenView';
import { randomUUID } from 'crypto';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import UploadProfile from './uploadProfile';
import Env from '@ioc:Adonis/Core/Env';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import { SpenseWebhookEventDataCodeEnum, SpenseWebhookNameEnum } from 'Contracts/enums/SbmSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { MixPanelQueueOptions } from 'App/Queues/MixPanelQueue';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import SbmCustomerWelcomeOfferService from 'App/Services/SbmCustomerWelcomeOfferService';
import { EmailCapturePayloadType } from '../CleverTap';
import CustomerDevice from 'App/Models/CustomerDevice';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CustomerSpenseService from 'App/Services/CustomerSpenseService';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import { DcbCustomerStatusEnum, DcbSpenseWebhookNameEnum } from 'Contracts/enums/DcbSpense';
import { DcbSpenseWebookEventAttributeType } from 'Contracts/types/DcbSpense';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import { ReferEarnRecipientEnum } from 'Contracts/enums/ReferEarnEnum';
import ReferEarnService from 'App/Services/ReferEarnService';
import { LenderEnum } from 'Contracts/enums/Lender';
import CustomerUpiAccount from 'App/Models/CustomerUpiAccount';

export type MixPanelNovioPayloadType = {
  event?: MixPanelEventsEnum | string;
  properties?: Record<string, unknown>;
};

export enum UploadStatusEnum {
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export type MixPanelUploadProfileType = {
  distinctId: string | '';
  profileData: Record<string, unknown>;
  customerId: number;
  step: MixPanelEventsEnum;
};

export type MixPanelSpenseWebhookPayloadType = {
  customerId: number;
  webhookData: SpenseWebookEventAttributeType;
  webhookName: SpenseWebhookNameEnum;
  eventName: MixPanelEventsEnum;
  journeyType?: SpenseJourneyTypeEnum;
  timestamp?: DateTime;
  isSbmVisa2Rupay?: boolean;
  lenderName?: string;
};

export type MixPanelDcbSpenseWebhookPayloadType = {
  customerId: number;
  webhookData: DcbSpenseWebookEventAttributeType;
  webhookName: DcbSpenseWebhookNameEnum;
  eventName: MixPanelEventsEnum;
  journeyType?: SpenseJourneyTypeEnum;
  timestamp?: DateTime | string;
};

export type MixPanelQueuePayload = {
  profileData?: MixPanelUploadProfileType;
  eventData?: MixPanelNovioPayloadType;
};

type CardIssuedReferralDetailsType = {
  referrerNovioCode: string;
  campaignId: string | null;
  refereeAmount: number;
  refereeCoin: number;
};

const MixPanelApiCodeMappings = {
  [MixPanelEventTypeEnum.UPLOAD_EVENT]: MonitoringCode.MIXPANEL_UPLOAD_EVENT,
  [MixPanelEventTypeEnum.UPLOAD_PROFILE]: MonitoringCode.MIXPANEL_UPLOAD_PROFILE,
};

class MixPanelService {
  public getMixPanelApiCode(code: MixPanelEventTypeEnum): MonitoringCode {
    return MixPanelApiCodeMappings[code];
  }

  public async handleRblNovioPayload({
    step,
    mobile,
    customerId,
    name,
  }: {
    step: MixPanelEventsEnum;
    mobile?: number;
    customerId?: number;
    name: string;
  }): Promise<MixPanelQueuePayload | null> {
    try {
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const customer =
        (await CustomerService.getCustomerByMobile(mobile)) ??
        (await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile));
      const customerCode = customer?.code;

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: customerCode,
          Name: _.startCase(_.lowerCase(name)),
          Mobile: mobile,
        },
      };

      const data = {
        mobile: customer.mobile,
        name: name,
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customerCode,
        profileData: data,
        customerId: customer.id,
        step: step,
      };

      return { eventData, profileData };
    } catch (error) {
      await this.storeError({ error, customerId, step });
      return null;
    }
  }

  public async recommendationCardList({
    step,
    mobile,
    customerId,
    name,
    recommendedCardsList,
  }: {
    step: MixPanelEventsEnum;
    mobile?: number;
    customerId?: number;
    name: string;
    recommendedCardsList?: string;
  }): Promise<MixPanelQueuePayload | null> {
    try {
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const customer =
        (await CustomerService.getCustomerByMobile(mobile)) ??
        (await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile));
      const customerCode = customer?.code;

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: customerCode,
          Name: _.startCase(_.lowerCase(name)),
          Mobile: mobile,
          'Recommended Card List': recommendedCardsList,
        },
      };

      const data = {
        mobile: customer.mobile,
        name: name,
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customerCode,
        profileData: data,
        customerId: customer.id,
        step: step,
      };

      return { eventData, profileData };
    } catch (error) {
      await this.storeError({ error, customerId, step });
      return null;
    }
  }

  public async handleCardVariant({
    step,
    mobile,
    customerId,
    name,
    selectedRblCardVariant,
  }: {
    step: MixPanelEventsEnum;
    mobile?: number;
    customerId?: number;
    name: string;
    selectedRblCardVariant?: string;
  }): Promise<MixPanelQueuePayload | null> {
    try {
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const customer =
        (await CustomerService.getCustomerByMobile(mobile)) ??
        (await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile));
      const customerCode = customer?.code;

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: customerCode,
          Name: _.startCase(_.lowerCase(name)),
          Mobile: mobile,
          'Card Variant': selectedRblCardVariant,
        },
      };

      const data = {
        mobile: customer.mobile,
        name: name,
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customerCode,
        profileData: data,
        customerId: customer.id,
        step: step,
      };

      return { eventData, profileData };
    } catch (error) {
      await this.storeError({ error, customerId, step });
      return null;
    }
  }

  public async offeredRblCardVariants({
    step,
    mobile,
    customerId,
    name,
    offeredRblCardVariants,
    creditLimit,
  }: {
    step: MixPanelEventsEnum;
    mobile?: number;
    customerId?: number;
    name: string;
    offeredRblCardVariants?: string;
    creditLimit?: number;
  }): Promise<MixPanelQueuePayload | null> {
    try {
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const customer =
        (await CustomerService.getCustomerByMobile(mobile)) ??
        (await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile));
      const customerCode = customer?.code;

      if (!customerCode) {
        throw new Error('Customer code not found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: customerCode,
          Name: _.startCase(_.lowerCase(name)),
          Mobile: mobile,
          'Card Variants': offeredRblCardVariants,
          'Credit Limit': creditLimit,
        },
      };

      const data = {
        mobile: customer.mobile,
        name: name,
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customerCode,
        profileData: data,
        customerId: customer.id,
        step: step,
      };

      return { eventData, profileData };
    } catch (error) {
      await this.storeError({ error, customerId, step });
      return null;
    }
  }

  private async storeError({
    error,
    customerId,
    step,
    type,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    customerId?: number;
    step: MixPanelEventsEnum;
    type?: MixPanelEventTypeEnum;
  }): Promise<void> {
    const message =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.response?.data?.message || error.message || error;
    await MixPanelRequestResponseLog.validateCreate({
      customerId,
      type,
      errorDetails: { message },
      step,
    });
  }

  public async uploadEvent({
    payload,
    customerId,
    step,
  }: {
    payload: MixPanelNovioPayloadType;
    customerId: number;
    step: MixPanelEventsEnum;
  }): Promise<UploadStatusEnum> {
    const type = MixPanelEventTypeEnum.UPLOAD_EVENT;
    try {
      const triggerEvent = new TriggerEvent();
      const response = await triggerEvent.call(payload);
      await MixPanelRequestResponseLog.validateCreate({
        ...response,
        customerId,
        request: payload,
        step: payload.event,
        type,
      });
      MonitoringService.logMetric({
        code: this.getMixPanelApiCode(type),
        responseTime: response.responseTime,
        status: 'success',
      });
      return UploadStatusEnum.SUCCESS;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getMixPanelApiCode(type), status: 'error', error });

      await this.storeError({
        error,
        customerId,
        step,
        type,
      });

      return UploadStatusEnum.ERROR;
    }
  }

  public async handleSpenseWebhook(params: MixPanelSpenseWebhookPayloadType): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: params.customerId });
      const mobile = await Mobile.findOneBy({ customerId: params.customerId });

      if (!params.eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      let customerCode;
      if (mobile) {
        customerCode =
          (await CustomerService.getCustomerByMobile(mobile.mobile)) ??
          (await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile.mobile));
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
        (MixPanelEventsEnum.MP_JOURNEY_STARTED === params.eventName ||
          SpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE === params?.webhookName)
          ? CrossSellEventMappings[
              customer.customerSbmLeadDetails?.homeJourneyExperience as keyof typeof CrossSellEventMappings
            ]
          : {};

      const data = {
        Name: customer.fullName,
        customerId: params.customerId,
        ...(cardIssuedDate ? { sbm_smt_card_issued_date: cardIssuedDate } : {}),
        ...(aadhaarExpiry ? { sbm_smt_aadhaar_expiry_basis_validation: aadhaarExpiry } : {}),
        ...(params.webhookData?.aadhaarExpiryBasisKarza
          ? { sbm_smt_aadhaar_expiry_basis_karza: params.webhookData?.aadhaarExpiryBasisKarza }
          : {}),
        ...([
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
        ].includes(params?.webhookName) &&
        (usage === 0 || usage)
          ? { sbm_credilio_current_utilization: `${usage}%` }
          : {}),
        ...([
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_THRESHOLD,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_UTILIZATION,
          SpenseWebhookNameEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD,
        ].includes(params?.webhookName) && threshold
          ? { sbm_credilio_current_threshold: threshold }
          : {}),
        ...(currentSpends === 0 || currentSpends ? { sbm_credilio_current_spends: currentSpends } : {}),
        sbm_journey_type: params.journeyType || null,
        sbm_version: customer?.customerSbmLeadDetails?.sbmVersion ?? customer?.sbmVersion ?? null,
        sbm_rupay_web_link: customer?.customerSbmLeadDetails?.meta?.webResumeLink || null,
        ...([
          SpenseWebhookNameEnum.BANKING_ONBOARDING_APPLICATION,
          SpenseWebhookNameEnum.BANKING_ONBOARDING_ACCOUNT,
        ].includes(params?.webhookName)
          ? { fd_application_flow: params.webhookData.fd_application_flow }
          : {}),
        ...(params.eventName === MixPanelEventsEnum.MP_JOURNEY_STARTED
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
      const eventData: MixPanelNovioPayloadType = {
        event: params.eventName,
        properties: {
          time: Math.floor(timestampInMillis / 1000),
          $insert_id: randomUUID(),
          distinct_id: customerCode?.code,
          lender_name: LenderEnum.SBM,
          eventData: Object.assign({ webhookName: params.webhookName }, params.webhookData, data, {
            ...(params.isSbmVisa2Rupay ? { is_sbm_visa2rupay: params.isSbmVisa2Rupay } : {}),
            ...(params.lenderName ? { lender_name: params.lenderName } : {}),
            ...(referrerCustomer && [MixPanelEventsEnum.MP_JOURNEY_STARTED].includes(params.eventName)
              ? { referrer_id: referrerCustomer.code, referrer_code: referrerCustomer.referralCode }
              : {}),
            ...crossSellJourneyPayload,
          }),
          ...(referralDetails
            ? {
                referrer_id: referralDetails.referrerNovioCode,
                campaign_id: referralDetails.campaignId,
                referee_amount: referralDetails.refereeAmount,
                referee_coin: referralDetails.refereeCoin,
              }
            : {}),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customerCode?.code ?? '',
        profileData: {
          ...data,
          ...(referralDetails
            ? {
                card_issued_referrer_id: referralDetails.referrerNovioCode,
                referral_campaign_id: referralDetails.campaignId,
              }
            : {}),
          ...(referrerCustomer && [MixPanelEventsEnum.MP_JOURNEY_STARTED].includes(params.eventName)
            ? { journey_started_referrer_id: referrerCustomer.code }
            : {}),
          ...([SpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE].includes(params.webhookName)
            ? { ...crossSellJourneyPayload }
            : {}),
        },
        customerId: params.customerId,
        step: params.eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbSpenseWebhook(params: MixPanelDcbSpenseWebhookPayloadType): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: params.customerId });
      const mobile = await Mobile.findOneBy({ customerId: params.customerId });

      if (!params.eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      let customerCode;
      if (mobile) {
        customerCode =
          (await CustomerService.getCustomerByMobile(mobile.mobile)) ??
          (await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile.mobile));
      }

      await customer?.load('customerDcbLeadDetails');
      const customerDcbLeadDetails = customer?.customerDcbLeadDetails;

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

      const crossSellJourneyPayload =
        customerDcbLeadDetails?.homeJourneyExperience &&
        (MixPanelEventsEnum.MP_DCB_JOURNEY_STARTED === params.eventName ||
          DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE === params?.webhookName)
          ? CrossSellEventMappings[customerDcbLeadDetails.homeJourneyExperience as keyof typeof CrossSellEventMappings]
          : {};

      const data = {
        Name: customer.fullName,
        customerId: params.customerId,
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
        dcb_journey_type: params.journeyType || null,
        dcb_rupay_web_link: customerDcbLeadDetails?.meta?.webResumeLink || null,
        ...([
          DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_APPLICATION,
          DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_ACCOUNT,
        ].includes(params?.webhookName)
          ? { fd_application_flow: params.webhookData.fd_application_flow }
          : {}),
        ...(params.eventName === MixPanelEventsEnum.MP_DCB_JOURNEY_STARTED
          ? {
              credit_card_journey_type: customer?.creditCardJourneyType,
              unification_variation: customer.securedCardVariation,
              dcb_card_variant: customerDcbLeadDetails.creditCardVariant,
              dcb_fd_amount: customerDcbLeadDetails.meta?.fdAmount,
            }
          : {}),
      };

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
      const eventData: MixPanelNovioPayloadType = {
        event: params.eventName,
        properties: {
          time: Math.floor(timestampInMillis / 1000),
          $insert_id: randomUUID(),
          distinct_id: customerCode?.code,
          eventData: Object.assign({ webhookName: params.webhookName }, params.webhookData, data, {
            ...(referrerCustomer && [MixPanelEventsEnum.MP_DCB_JOURNEY_STARTED].includes(params.eventName)
              ? { referrer_id: referrerCustomer.code, referrer_code: referrerCustomer.referralCode }
              : {}),
            ...crossSellJourneyPayload,
          }),
          ...(referralDetails
            ? {
                referrer_id: referralDetails.referrerNovioCode,
                campaign_id: referralDetails.campaignId,
                referee_amount: referralDetails.refereeAmount,
                referee_coin: referralDetails.refereeCoin,
              }
            : {}),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customerCode?.code ?? '',
        profileData: {
          ...data,
          ...(referralDetails
            ? {
                card_issued_referrer_id: referralDetails.referrerNovioCode,
                referral_campaign_id: referralDetails.campaignId,
              }
            : {}),

          ...(referrerCustomer && [MixPanelEventsEnum.MP_DCB_JOURNEY_STARTED].includes(params.eventName)
            ? { journey_started_referrer_id: referrerCustomer.code }
            : {}),
          ...([DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE].includes(params.webhookName)
            ? { ...crossSellJourneyPayload }
            : {}),
        },
        customerId: params.customerId,
        step: params.eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async handleIobWebhook(params: Record<string, any>): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: params.customerId });
      const mobile = await Mobile.findOneBy({ customerId: params.customerId });

      if (!params.eventName) {
        throw new Error('Event Name Not Found');
      }
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      let customerCode;
      if (mobile) {
        customerCode =
          (await CustomerService.getCustomerByMobile(mobile.mobile)) ??
          (await UnregisteredCustomerService.getUnregisteredCustomerByMobile(mobile.mobile));
      }

      const data = {
        Name: customer.fullName,
        customerId: params.customerId,
      };

      const timestampInMillis = !params.timestamp
        ? DateTime.now().toMillis()
        : typeof params.timestamp === 'string'
        ? DateTime.fromISO(params.timestamp).toMillis()
        : params.timestamp.toMillis();

      const eventData: MixPanelNovioPayloadType = {
        event: params.eventName,
        properties: {
          time: Math.floor(timestampInMillis / 1000),
          $insert_id: randomUUID(),
          distinct_id: customerCode?.code,
          eventData: Object.assign({ webhookName: params.webhookName }, params.webhookData, data),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customerCode?.code ?? '',
        profileData: {
          ...data,
        },
        customerId: params.customerId,
        step: params.eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async uploadProfile({
    distinctId,
    profileData,
    customerId,
    step,
  }: {
    distinctId: string | '';
    profileData: Record<string, unknown>;
    customerId: number;
    step: MixPanelEventsEnum;
  }): Promise<UploadStatusEnum> {
    const type = MixPanelEventTypeEnum.UPLOAD_PROFILE;
    try {
      const uploadProfileRequestData = {
        token: Env.get('MP_USERNAME'),
        distinctId,
        profileData,
      };

      const uploadProfile = new UploadProfile();
      const response = await uploadProfile.call(uploadProfileRequestData);
      await MixPanelRequestResponseLog.validateCreate({
        ...response,
        customerId,
        request: uploadProfileRequestData,
        step,
        responseTime: response.responseTime,
        type: MixPanelEventTypeEnum.UPLOAD_PROFILE,
      });
      MonitoringService.logMetric({
        code: this.getMixPanelApiCode(type),
        responseTime: response.responseTime,
        status: 'success',
      });
      return UploadStatusEnum.SUCCESS;
    } catch (error) {
      MonitoringService.logMetric({ code: this.getMixPanelApiCode(type), status: 'error', error });
      await this.storeError({ error, customerId, step, type });
      return UploadStatusEnum.ERROR;
    }
  }

  public async handleEmailCapture({
    step,
    customerId,
    journeyType,
  }: EmailCapturePayloadType & { step: MixPanelEventsEnum }): Promise<MixPanelQueuePayload> {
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
        customerId,
        Name: customer.fullName,
        ...(journeyType ? { sbm_initiated_journey_type: journeyType, sbm_journey_type: journeyType } : {}),
      };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: data,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step: eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbEmailCapture({
    step,
    customerId,
    journeyType,
  }: EmailCapturePayloadType & { step: MixPanelEventsEnum }): Promise<MixPanelQueuePayload> {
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
        customerId,
        Name: customer.fullName,
        ...(journeyType ? { dcb_initiated_journey_type: journeyType, dcb_journey_type: journeyType } : {}),
      };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: data,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step: eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleAccountCreationSuccess({ customerId }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const eventName = MixPanelEventsEnum.MP_ACCOUNT_CREATION_SUCCESS;
      await customer.load('customerSbmLeadDetails');

      const cardIssuedDate = this.formatCardIssuedDate(customer.customerSbmLeadDetails?.cardIssuedDate);

      const data = {
        Name: customer.fullName,
        customerId,
        sbm_smt_card_issued_date: cardIssuedDate,
      };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: data,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step: eventName,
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

  public async handleRegistrationComplete({
    customerId,
    timestamp,
    journeyType,
    sourceType,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const eventName = MixPanelEventsEnum.MP_CUSTOMER_REGISTRATION_COMPLETE;

      const lenderDeeplink = customer?.meta?.lenderDeeplink;

      const data = {
        Name: customer.fullName,
        unification_variation: customer.securedCardVariation,
        credit_card_journey_type: customer.creditCardJourneyType,
        customer_details_capture_type: customer?.meta?.customerDetailsCaptureType || 'NA',
        is_eligible_for_novio_cards_section: customer.meta?.isEligibleForNovioCardsSection ?? false,
        onboarding_lender_deeplink_assignment: lenderDeeplink?.onboardingAssignment || 'NA',
        is_lender_deeplink_received_for_assignment: lenderDeeplink?.isReceivedForAssignment || 'NA',
        is_lender_reassigned_from_deeplink: lenderDeeplink?.isReAssignedFromDeepLink || 'NA',
        lender_deeplink_remark: lenderDeeplink?.remark || 'NA',
      };

      const referrerCustomer = await this.getReferrerCustomer(customer.referrerCode);
      const timestampInMillis = !timestamp
        ? DateTime.now().toMillis()
        : typeof timestamp === 'string'
        ? DateTime.fromISO(timestamp).toMillis()
        : timestamp.toMillis();

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(timestampInMillis / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: data,
          journeyType: journeyType || null,
          source: sourceType || null,
          ...(referrerCustomer
            ? { referrer_id: referrerCustomer.code, referrer_code: referrerCustomer.referralCode }
            : {}),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: { ...data, ...(referrerCustomer ? { registration_referrer_id: referrerCustomer.code } : {}) },
        customerId: customerId ?? 0,
        step: eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmWelcomeOffers({ customerId, step }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const sbmCustomerWelcomeOffer = await SbmCustomerWelcomeOffer.findOneBy({ customerId: customer.id });
      if (!sbmCustomerWelcomeOffer) {
        throw new Error('Customer SBM welcome offer not found');
      }

      const data = { Name: customer.fullName };
      const partnerName = SbmCustomerWelcomeOfferService.getOfferPartnerName(sbmCustomerWelcomeOffer.offer);

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          offer_number: sbmCustomerWelcomeOffer.offer || null,
          partner_name: partnerName,
          offer_code: sbmCustomerWelcomeOffer.promoCode || null,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmWelcomeOfferPageVisited({
    customerId,
    step,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const data = { Name: customer.fullName };

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step,
      };

      return { eventData, profileData };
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          sourceType,
          organizationName,
          channelName,
          AssignedAdvisor: assignedAdvisor,
        },
        customerId: customerId ?? 0,
        step,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          sourceType,
          organizationName,
          channelName,
          AssignedAdvisor: assignedAdvisor,
        },
        customerId: customerId ?? 0,
        step,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          sourceType,
          organizationName,
          channelName,
          AssignedAdvisor: assignedAdvisor,
        },
        customerId: customerId ?? 0,
        step,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          sourceType,
          organizationName,
          channelName,
          AssignedAdvisor: assignedAdvisor,
        },
        customerId: customerId ?? 0,
        step,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          Name: customer.fullName,
        },
        customerId: customerId ?? 0,
        step,
      };

      const customerSbmTransactionLedger = await CustomerSbmTransactionLedger.find(customerSbmTransactionLedgerId);

      const spendDetails = await CustomerSpenseService.getCustomerSbmSpends(customer.id);

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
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
      };

      return {
        profileData,
        eventData,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsRedeemed({
    customerId,
    brandName,
    amountPaid,
    novioCoinsRedeemed,
    novioCoinsAvailableBalance,
    voucherValue,
    discount,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_COINS_REDEEMED;

      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const data = { Name: customer.fullName, customerId };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: Object.assign(
            {
              amount_paid: amountPaid,
              novio_coins_redeemed: novioCoinsRedeemed,
              voucher_value: voucherValue,
              discount,
              brand_name: brandName,
              novio_coins_available_balance: novioCoinsAvailableBalance,
            },
            data,
          ),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customer.id,
        step: eventName,
      };

      return { eventData, profileData };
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_INITIATED;

      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const data = { Name: customer.fullName, customerId };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: Object.assign(
            {
              amount_to_be_paid: amountPaid,
              novio_coins_to_redeem: novioCoinsRedeemed,
              voucher_value: voucherValue,
              discount,
              brand_name: brandName,
            },
            data,
          ),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customer.id,
        step: eventName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_COINS_PAYMENT_STATUS;

      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = { Name: customer.fullName, customerId };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: Object.assign(
            {
              amount_to_be_paid: amountPaid,
              novio_coins_redeemed: novioCoinsRedeemed,
              voucher_value: voucherValue,
              discount,
              brand_name: brandName,
              payment_status: paymentStatus,
              transaction_status: transactionStatus,
              transaction_payment_status: transactionPaymentStatus,
            },
            data,
          ),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customer.id,
        step: eventName,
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
    novioNormalCoinsSpentTillDate,
    novioPromotionalCoinsSpentTillDate,
    novioNormalCoinsHold,
    novioPromotionalCoinsHold,
    promotionCoinsReceivedDate,
    customerId,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_COINS_BALANCE;

      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customer.id,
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

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customer.id,
        step: eventName,
      };
      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsEligibleStatus({
    customerId,
    novioCoinsEligibleStatus,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_COINS_ELIGIBLE_STATUS;
      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customerId,
        Name: customer.fullName,
        novio_coins_eligible_status: novioCoinsEligibleStatus,
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customer.id,
        step: eventName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_COINS_PROMOTIONAL_EXPIRATION;
      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customerId,
        Name: customer.fullName,
        novio_coins_promotional_expiration_date: novioCoinsPromotionalExpirationDate,
        novio_coins_promotional_expiration_count: novioCoinsPromotionalExpirationCount,
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customer.id,
        step: eventName,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNovioCoinsTotalExpired({
    customerId,
    novioCoinsTotalExpired,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_COINS_TOTAL_EXPIRED;
      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customerId,
        Name: customer.fullName,
        novio_coins_total_expired: novioCoinsTotalExpired,
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customer.id,
        step: eventName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_SUCCESS;

      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customer.id,
        Name: customer.fullName,
      };
      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            ...data,
            credit_score: creditScore,
            plan_type: planType,
            customer_name: customer.fullName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_SCORE_PAYMENT_FAILED;

      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customer.id,
        Name: customer.fullName,
      };
      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            ...data,
            credit_score: creditScore,
            plan_type: planType,
            customer_name: customer.fullName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_SCORE_BUREAU_REFRESH;

      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customer.id,
        Name: customer.fullName,
      };
      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            ...data,
            update_date: updateDate,
            updated_score: updatedScore,
            score_change: scoreChange,
            score_change_increase: scoreChangeIncrease,
            accounts_with_advacerse_remarks: accountsWithAdverseRemarks,
            overdue,
            late_payment: latePayment,
            credit_usage: creditUsage,
            credit_enquiries: creditEnquiries,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const eventName = MixPanelEventsEnum.MP_NOVIO_SCORE_PLAN_PURCHASE_SUCCESS;

      if (!customer) {
        throw new Error('Customer Not Found');
      }
      const data = {
        customerId: customer.id,
        Name: customer.fullName,
      };
      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            ...data,
            new_plan: newPlan,
            old_plan: oldPlan,
            update_date: updateDate,
            customer_name: customer.fullName,
            plan_expired: planExpired ? 'Yes' : '',
            plan_id: planId,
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

  public async handleCustomerOnboardingJourney({
    customerId,
    screenName,
    step,
    onboardingJourneyType,
    customerDetailsCaptureType,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const eventName = step;

      const data = {
        Name: customer?.fullName,
        customer_name: customer?.fullName,
        onboardingJourneyType,
      };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            ...data,
            screen_name: screenName,
            onboarding_journey_type: onboardingJourneyType,
            customer_name: customer.fullName,
            ...(customerDetailsCaptureType ? { customer_details_capture_type: customerDetailsCaptureType } : {}),
          },
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step: eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleNsPiValidation({
    customerId,
    panValidationStatus,
    failedReason,
    name,
    retryCount,
    step,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const eventName = step;

      const data = {
        Name: name || customer?.fullName,
      };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          ...data,
          screen_name: 'Personal Info Validation',
          status: panValidationStatus,
          ...(failedReason ? { failed_reason: failedReason } : {}),
          retry_count: retryCount || 0,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step: eventName,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOnboardingPiScreenValidation({
    customerId,
    panValidationStatus,
    failedReason,
    name,
    retryCount,
    step,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const eventName = step;

      const data = {
        Name: name || customer?.fullName,
      };

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          ...data,
          screen_name: 'onboarding_pi_screen',
          status: panValidationStatus,
          ...(failedReason ? { failed_reason: failedReason } : {}),
          retry_count: retryCount || 0,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: data,
        customerId: customerId ?? 0,
        step: eventName,
      };

      return { eventData, profileData };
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

  public async handleSimBindingTracking({
    customerId,
    eventName,
    sbmSimBinding,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const customerDevice = await CustomerDevice.findOneBy({ customerId });
      const sbmCustomerDetail = await SbmCustomerDetail.findOneBy({ customerId });

      const data = { timestamp: DateTime.local().toFormat('dd-MM-yyyy HH:mm:ss'), platform: customerDevice?.platform };

      if (eventName === MixPanelEventsEnum.SBM_SIM_BINDING_INITIATED) {
        Object.assign(data, {
          initiated_count: sbmCustomerDetail?.simBindingInitiatedCount,
        });
      } else if (eventName === MixPanelEventsEnum.SBM_SIM_BINDING_BIND) {
        Object.assign(data, {
          hash: sbmSimBinding?.hash,
          vmn: sbmSimBinding?.vmn,
          device_id: sbmSimBinding?.deviceId,
          sim_identifier: sbmSimBinding?.simIdentifier,
        });
      } else if (eventName === MixPanelEventsEnum.SBM_SIM_BINDING_SMS_WEBHOOK) {
        Object.assign(data, {
          from: sbmSimBinding?.callbackFrom,
          message: sbmSimBinding?.callbackMessage,
          provider: sbmSimBinding?.serviceProvider,
          error: sbmSimBinding?.errorMessage,
        });
      }

      const eventData: MixPanelNovioPayloadType = {
        event: eventName as MixPanelEventsEnum,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: data,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          name: customer.fullName,
        },
        customerId: customerId ?? 0,
        step: eventName as MixPanelEventsEnum,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbSpenseSimBindingTracking({
    customerId,
    eventName,
    dcbSimBinding,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const customerDevice = await CustomerDevice.findOneBy({ customerId });
      const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId });

      const data = { timestamp: DateTime.local().toFormat('dd-MM-yyyy HH:mm:ss'), platform: customerDevice?.platform };
      if (eventName === MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_INITIATED) {
        Object.assign(data, {
          initiated_count: dcbCustomerDetail?.simBindingInitiatedCount,
        });
      } else if (eventName === MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_BIND) {
        Object.assign(data, {
          hash: dcbSimBinding?.hash,
          vmn: dcbSimBinding?.vmn,
          device_id: dcbSimBinding?.deviceId,
          sim_identifier: dcbSimBinding?.simIdentifier,
        });
      } else if (eventName === MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_SMS_WEBHOOK) {
        Object.assign(data, {
          from: dcbSimBinding?.callbackFrom,
          message: dcbSimBinding?.callbackMessage,
          provider: dcbSimBinding?.serviceProvider,
          error: dcbSimBinding?.errorMessage,
        });
      }

      const eventData: MixPanelNovioPayloadType = {
        event: eventName as MixPanelEventsEnum,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          eventData: data,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          name: customer.fullName,
        },
        customerId: customerId ?? 0,
        step: eventName as MixPanelEventsEnum,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleSbmSmtCardClosureWithDrawal({
    step,
    customerId,
    cardClosureInitiatedAt,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error('Mobile not found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          card_closure_initiated_at: cardClosureInitiatedAt,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer not found');
      }

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          utm_campaign: utmCampaign,
          utm_source: utmSource,
        },
        customerId: customerId ?? 0,
        step,
      };
      return {
        profileData,
      };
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
    step,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const eventData = {
        event: step as MixPanelEventsEnum,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          status,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          deeplink_type: deeplinkType,
          yes_eligible: yesEligible,
          sbm_eligible: sbmEligible,
          applied_for_yes_bank: appliedForYesBank,
          dcb_eligible: customer.showDcb,
        },
        customerId: customerId ?? 0,
        step,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          status: techStatus,
          sub_status: subStatus,
          lender_name: lenderName,
          card_name: cardName,
          phone: mobile.mobile,
          name: customer.fullName,
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOrganizationAttributionProfileData({
    step,
    customerId,
    organizationName,
    channelName,
    sourceType,
    assignedAdvisor,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer?.code}`,
        profileData: {
          organizationName,
          channelName,
          sourceType,
          AssignedAdvisor: assignedAdvisor,
        },
        customerId: customerId ?? 0,
        step,
      };

      return { profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOrganizationAttributionReassignment({
    step,
    customerId,
    organizationName,
    channelName,
    sourceType,
    assignedAdvisor,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer?.code}`,
        profileData: {
          organizationName,
          channelName,
          sourceType,
          AssignedAdvisor: assignedAdvisor,
        },
        customerId: customerId ?? 0,
        step,
      };
      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          organizationName,
          channelName,
          sourceType,
        },
      };

      return { profileData, eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOliveUpiEvent({
    customerId,
    step,
    oliveUpiEventData,
    eventName,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const eventData: MixPanelNovioPayloadType = {
        event: eventName || step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          ...oliveUpiEventData,
        },
      };

      let profileData;
      if (oliveUpiEventData && oliveUpiEventData.upi_status) {
        profileData = {
          distinctId: `${customer.code}`,
          profileData: { upi_status: oliveUpiEventData.upi_status },
          customerId: customerId ?? 0,
          step: (eventName || step) as MixPanelEventsEnum,
        };
      }

      return profileData ? { eventData, profileData } : { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleCustomerUpiRegistered({ customerId }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const eventData: MixPanelNovioPayloadType = {
      event: MixPanelEventsEnum.CUSTOMER_UPI_REGISTERED,
      properties: {
        time: Math.floor(DateTime.now().toMillis() / 1000),
        $insert_id: randomUUID(),
        distinct_id: `${customer.code}`,
        is_upi_active: true,
        upi_status: customer.upiStatus,
      },
    };

    const profileData: MixPanelUploadProfileType = {
      distinctId: `${customer.code}`,
      profileData: {
        is_upi_active: true,
        upi_status: customer.upiStatus,
      },
      customerId: customerId ?? 0,
      step: MixPanelEventsEnum.CUSTOMER_UPI_REGISTERED,
    };

    return { eventData, profileData };
  }

  public async handleYesJourneyStart({ customerId }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const referrerCustomer = await this.getReferrerCustomer(customer.referrerCode);
    if (!referrerCustomer) {
      return {};
    }

    const eventData: MixPanelNovioPayloadType = {
      event: MixPanelEventsEnum.YES_JOURNEY_START,
      properties: {
        time: Math.floor(DateTime.now().toMillis() / 1000),
        $insert_id: randomUUID(),
        distinct_id: `${customer.code}`,
        referrer_id: referrerCustomer.code,
      },
    };

    const profileData: MixPanelUploadProfileType = {
      distinctId: `${customer.code}`,
      profileData: {
        journey_started_referrer_id: referrerCustomer.code,
      },
      customerId: customerId ?? 0,
      step: MixPanelEventsEnum.YES_JOURNEY_START,
    };

    return { eventData, profileData };
  }

  public async handleRefereeSuccess({ customerId }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const referralDetails = await this.getCardIssuedReferralDetails(customer.id);
    if (!referralDetails) {
      return {};
    }

    const eventData: MixPanelNovioPayloadType = {
      event: MixPanelEventsEnum.REFEREE_SUCCESS,
      properties: {
        time: Math.floor(DateTime.now().toMillis() / 1000),
        $insert_id: randomUUID(),
        distinct_id: `${customer.code}`,
        referrer_id: referralDetails.referrerNovioCode,
        campaign_id: referralDetails.campaignId,
        referee_amount: referralDetails.refereeAmount,
        referee_coin: referralDetails.refereeCoin,
      },
    };

    const profileData: MixPanelUploadProfileType = {
      distinctId: `${customer.code}`,
      profileData: {
        card_issued_referrer_id: referralDetails.referrerNovioCode,
        referral_campaign_id: referralDetails.campaignId,
      },
      customerId: customerId ?? 0,
      step: MixPanelEventsEnum.REFEREE_SUCCESS,
    };

    return { eventData, profileData };
  }

  public async handleReferralSuccess({
    customerId,
    refereeId,
    referralNumber,
    campaignId,
    referralAmount,
    referralCoin,
    totalReferralNumber,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const eventData: MixPanelNovioPayloadType = {
      event: MixPanelEventsEnum.REFERRAL_SUCCESS,
      properties: {
        time: Math.floor(DateTime.now().toMillis() / 1000),
        $insert_id: randomUUID(),
        distinct_id: `${customer.code}`,
        referee_id: refereeId,
        referral_number: referralNumber,
        campaign_id: campaignId,
        referral_amount: referralAmount,
        total_referral_number: totalReferralNumber,
        referral_coin: referralCoin,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const eventData: MixPanelNovioPayloadType = {
      event: MixPanelEventsEnum.TRAVEL_PROMO_COINS_ELIGIBILITY_CHECK,
      properties: {
        time: Math.floor(DateTime.now().toMillis() / 1000),
        $insert_id: randomUUID(),
        distinct_id: `${customer.code}`,
        is_eligible: isEligible,
        ineligibility_reason: ineligibilityReason,
        existing_balance: existingBalance,
        card_id: cardId,
        user_id: userId,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    const customer = await Customer.findOneBy({ id: customerId });
    if (!customer) {
      throw new Error('Customer Not Found');
    }

    const eventData: MixPanelNovioPayloadType = {
      event: MixPanelEventsEnum.TRAVEL_PROMO_COINS_CREDITED,
      properties: {
        time: Math.floor(DateTime.now().toMillis() / 1000),
        $insert_id: randomUUID(),
        distinct_id: `${customer.code}`,
        coins_status: coinsStatus,
        credit_date: creditDate,
        expiry_date: expiryDate,
        source,
        status: creditStatus,
        failed_reason: failedReason,
      },
    };

    return { eventData };
  }

  public async handleDcbCardVariantUpdate({
    customerId,
    step,
    dcbCardVariant,
    eventName,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          dcb_card_variant: dcbCardVariant,
        },
        customerId: customerId ?? 0,
        step,
      };
      const eventData: MixPanelNovioPayloadType = {
        event: eventName || step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          dcb_card_variant: dcbCardVariant,
        },
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleOnArrivalWebhook({
    customerId,
    eventName,
    onArrivalWebhookData,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const resolvedEventName = eventName ?? '';

      const eventData: MixPanelNovioPayloadType = {
        event: resolvedEventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          phone: mobile.mobile,
          name: customer.fullName,
          ...onArrivalWebhookData,
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer?.code}`,
        profileData: {
          phone: mobile.mobile,
          name: customer.fullName,
        },
        customerId: customer.id,
        step: resolvedEventName as MixPanelEventsEnum,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleVisa2RupayOutstandingApi({
    customerId,
    response,
    step,
    isVisaCustomer,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const profileData: MixPanelUploadProfileType = {
        distinctId: `${customer.code}`,
        profileData: {
          isVisaCustomer,
        },
        customerId: customerId ?? 0,
        step,
      };

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          ...response,
        },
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          credit_card_journey_type: 'SBM',
          customer_id: `${customer?.code}`,
          sbm_journey_type: journeyType,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const resolvedEventName = eventName ?? '';

      const eventData: MixPanelNovioPayloadType = {
        event: resolvedEventName,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          phone: mobile.mobile,
          name: customer.fullName,
          ...upiWebhookData,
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
        const profileData: MixPanelUploadProfileType = {
          distinctId: `${customer.code}`,
          profileData: profileFields,
          customerId: customerId ?? 0,
          step: resolvedEventName as MixPanelEventsEnum,
        };
        return { eventData, profileData };
      }

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleAirpayRefund({
    customerId,
    orderId,
    productType,
    amountPaid,
    transactionStatus,
    transactionPaymentStatus,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: MixPanelEventsEnum.AIRPAY_CHARGEBACK,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          phone: mobile.mobile,
          name: customer.fullName,
          eventData: {
            customerId: customer.id,
            customer_name: customer.fullName,
            order_id: orderId,
            product_type: productType,
            refund_amount: amountPaid,
            transaction_status: transactionStatus,
            refund_status: transactionPaymentStatus,
          },
        },
      };

      return { eventData };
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: MixPanelEventsEnum.PAYU_CHARGEBACK,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          phone: mobile.mobile,
          name: customer.fullName,
          eventData: {
            customerId: customer.id,
            customer_name: customer.fullName,
            order_id: orderId,
            product_type: productType,
            refund_amount: amountPaid,
            transaction_status: transactionStatus,
            refund_status: transactionPaymentStatus,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            customerId: customer.id,
            customer_name: customer.fullName,
            total_referee_coin_earned: totalRefereeCoinEarned,
            total_referee_amount_earned: totalRefereeAmountEarned,
            date: DateTime.now().toFormat('dd-MM-yyyy'),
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            customerId: customer.id,
            customer_name: customer.fullName,
            total_referral_amount_earned: totalReferralAmountEarned,
            total_referral_coin_earned: totalReferralCoinEarned,
            total_referral_count: totalReferralCount,
            date: DateTime.now().toFormat('dd-MM-yyyy'),
          },
        },
      };

      return { eventData };
    } catch (error) {
      throw error;
    }
  }

  public async handleLeadExpired({
    customerId,
    customerLeadId,
    lenderName,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: MixPanelEventsEnum.LEAD_EXPIRED,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
            customerId: customer.id,
            customer_lead_id: customerLeadId,
            lender_name: lenderName,
            date: DateTime.now().toFormat('dd-MM-yyyy'),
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
    apiStatus,
    screenName,
    cardName,
    fdAmount,
    failedReason,
    rejectReason,
    retryCount,
    eventName,
    customerType,
    lastApiCalled,
    nextApiToCall,
    iobJourneyType,
    creditCardJourneyType,
    vkycStatus,
    description,
    creditLimit,
    paymentFlow,
    errorReason,
    timestamp,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      let referralDetails: CardIssuedReferralDetailsType | null = null;
      if (customerId) {
        try {
          referralDetails = await this.getCardIssuedReferralDetails(customerId);
        } catch {
          // Silently fail referral lookup
        }
      }

      const referralEventFields = referralDetails
        ? {
            referrer_id: referralDetails.referrerNovioCode,
            campaign_id: referralDetails.campaignId,
            referee_amount: referralDetails.refereeAmount,
            referee_coin: referralDetails.refereeCoin,
          }
        : {};

      const time =
        typeof timestamp === 'string'
          ? DateTime.fromISO(timestamp).toMillis()
          : DateTime.isDateTime(timestamp)
          ? timestamp.toMillis()
          : DateTime.now().toMillis();

      const eventData: MixPanelNovioPayloadType = {
        event: eventName,
        properties: {
          time: time / 1000,
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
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
          ...referralEventFields,
          ...(paymentFlow ? { payment_flow: paymentFlow } : {}),
          ...(errorReason ? { error_reason: errorReason } : {}),
        },
      };

      const profileData: MixPanelUploadProfileType = {
        distinctId: customer?.code ?? '',
        profileData: {
          Name: customer.fullName,
          ...(referralDetails
            ? {
                card_issued_referrer_id: referralDetails.referrerNovioCode,
                referral_campaign_id: referralDetails.campaignId,
              }
            : {}),
        },
        customerId: customer.id,
        step: eventName as MixPanelEventsEnum,
      };

      return { eventData, profileData };
    } catch (error) {
      throw error;
    }
  }

  public async handleUserRetentionSuccess({
    customerId,
    step,
    srNumber,
    description,
    lenderName,
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          sr_no: srNumber,
          description,
          lender_name: lenderName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: MixPanelEventsEnum.MP_SPEND_VOUCHER_ASSIGNED,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: MixPanelEventsEnum.MP_SPEND_VOUCHER_CLAIMED,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          eventData: {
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

  public async handleYesSimBindingSuccess({ customerId }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: MixPanelEventsEnum.YES_SIM_BINDING_SUCCESS,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          phone: mobile.mobile,
          name: customer.fullName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }

      const eventData: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer.code}`,
          phone: mobile.mobile,
          name: customer.fullName,
          card_name: cardName,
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
  }: MixPanelQueueOptions): Promise<MixPanelQueuePayload> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error('Customer Not Found');
      }

      const eventDataPayload: MixPanelNovioPayloadType = {
        event: step,
        properties: {
          time: Math.floor(DateTime.now().toMillis() / 1000),
          $insert_id: randomUUID(),
          distinct_id: `${customer?.code}`,
          ...(eventData as Record<string, unknown>),
        },
      };

      return { eventData: eventDataPayload };
    } catch (error) {
      throw error;
    }
  }
}

export default new MixPanelService();
