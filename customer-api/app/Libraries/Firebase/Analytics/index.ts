import UploadEventService, { UploadEventRequestDataType } from 'App/Libraries/Firebase/Analytics/uploadEvent';
import Customer from 'App/Models/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';
import FirebaseAnalyticsRequestResponseLog from 'App/Models/FirebaseAnalyticsRequestResponseLog';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { AppPlatform } from 'Contracts/enums/Core';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import { DcbSpenseWebookEventAttributeType } from 'Contracts/types/DcbSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { FirebaseAnalyticsEventEnum } from './contract/enums';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';

type ResponseType = {
  requestRaw: string;
  responseRaw: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response?: Record<string, any>;
};

class FirebaseAnalyticsService {
  public async uploadEvent(
    payload: Partial<UploadEventRequestDataType>,
    customerId: number,
    platform: AppPlatform,
  ): Promise<ResponseType> {
    const code = MonitoringCode.FIREBASE_ANALYTICS_UPLOAD_EVENT;
    try {
      const uploadEventService = new UploadEventService();
      const eventResponse = await uploadEventService.call(payload, platform);
      await FirebaseAnalyticsRequestResponseLog.validateCreate({
        step: payload.events?.name,
        customerId,
        request: payload,
        ...eventResponse,
      });
      if (!eventResponse.response?.success) {
        throw new Error(`Firebase Analytics Event Upload Failed: ${eventResponse.responseRaw}`);
      }
      MonitoringService.logMetric({
        code,
        responseTime: eventResponse.responseTime,
        status: 'success',
      });
      return eventResponse;
    } catch (error) {
      await FirebaseAnalyticsRequestResponseLog.validateCreate({
        step: payload.events?.name,
        customerId,
        request: payload,
        responseRaw: '',
        errorDetails: error,
      });
      MonitoringService.logMetric({ code, status: 'error', error: { error } });
      throw new Error(error);
    }
  }

  public async handleOnboardingOtpSubmit(
    customer: Customer,
    {
      onboardingJourneyType,
      screenName,
    }: {
      onboardingJourneyType: SpenseJourneyTypeEnum;
      screenName?: string;
    },
    deviceInformation: CustomerDevice,
  ): Promise<Partial<UploadEventRequestDataType>> {
    const eventName = FirebaseAnalyticsEventEnum.FB_ONBOARDING_OTP_SUBMIT;
    let eventValue = {
      customer_id: customer.code,
      onboarding_journeyType: onboardingJourneyType,
      unification_variation: customer.securedCardVariation,
      screen_name: screenName,
      engagement_time_msec: 1,
    };

    if (!Utils.isProduction()) {
      eventValue = Object.assign(eventValue, { debug_mode: 1 });
    }

    return {
      appInstanceId: deviceInformation.appInstanceId,
      nonPersonalizedAds: false,
      userId: customer.code,
      events: {
        name: eventName,
        params: eventValue,
      },
    };
  }

  public async handleRegistrationCompleted(
    customer: Customer,
    {
      journeyType,
    }: {
      journeyType: SpenseJourneyTypeEnum;
    },
    deviceInformation: CustomerDevice,
  ): Promise<Partial<UploadEventRequestDataType>> {
    const eventName = FirebaseAnalyticsEventEnum.FB_REGISTRATION_COMPLETED;

    const birthDate = customer.birthDate ? DateTime.fromISO(String(customer.birthDate)) : null;
    const age = birthDate ? Math.floor(DateTime.now().diff(birthDate, 'years').years) : 'NA';

    let eventValue = {
      customer_id: customer.code,
      age,
      journey_type: journeyType || null,
      unification_variation: customer.securedCardVariation,
      engagement_time_msec: 1,
    };

    if (!Utils.isProduction()) {
      eventValue = Object.assign(eventValue, { debug_mode: 1 });
    }

    return {
      appInstanceId: deviceInformation.appInstanceId,
      nonPersonalizedAds: false,
      userId: customer.code,
      events: {
        name: eventName,
        params: eventValue,
      },
    };
  }

  public async handleSpenseWebhook(
    customer: Customer,
    {
      eventName,
      webhookName,
      webhookData,
      fdAmount,
      afRevenue,
    }: {
      eventName: string;
      webhookName: string;
      webhookData: SpenseWebookEventAttributeType;
      fdAmount?: number;
      afRevenue?: number;
    },
    deviceInformation: CustomerDevice,
  ): Promise<UploadEventRequestDataType> {
    await customer?.load('customerSbmLeadDetails');

    if (!eventName) {
      throw new Error('Event Name Not Found');
    }
    let haveFdAmount = {};
    if (fdAmount) {
      haveFdAmount = { fd_amount: fdAmount };
    }
    if (afRevenue) {
      haveFdAmount = { ...haveFdAmount, af_revenue: afRevenue };
    }
    let eventValue = Object.assign(
      {
        card_variant_name: 'SBM novio Credit Card',
        lead_id: customer.customerSbmLeadDetails?.credilioLeadId,
        customer_id: customer.code,
        webhookName,
        engagement_time_msec: 1,
        ...haveFdAmount,
      },
      webhookData,
    );

    if (!Utils.isProduction()) {
      eventValue = Object.assign(eventValue, { debug_mode: 1 });
    }

    return {
      appInstanceId: deviceInformation.appInstanceId,
      nonPersonalizedAds: false,
      userId: customer.code,
      events: {
        name: eventName,
        params: {
          ...eventValue,
        },
      },
    };
  }

  public async handleDcbSpenseWebhook(
    customer: Customer,
    {
      eventName,
      webhookName,
      webhookData,
      afRevenue,
    }: {
      eventName: string;
      webhookName: string;
      webhookData: DcbSpenseWebookEventAttributeType;
      afRevenue?: number;
    },
    deviceInformation: CustomerDevice,
  ): Promise<UploadEventRequestDataType> {
    await customer?.load('customerDcbLeadDetails');

    if (!eventName) {
      throw new Error('Event Name Not Found');
    }

    let eventValue = Object.assign(
      {
        card_variant_name: 'DCB Credilio Credit Card',
        lead_id: customer.customerDcbLeadDetails?.credilioLeadId,
        customer_id: customer.code,
        webhookName,
        engagement_time_msec: 1,

        ...(afRevenue ? { af_revenue: afRevenue } : {}),
      },
      webhookData,
    );
    if (!Utils.isProduction()) {
      eventValue = Object.assign(eventValue, { debug_mode: 1 });
    }

    return {
      appInstanceId: deviceInformation.appInstanceId,
      nonPersonalizedAds: false,
      userId: customer.code,
      events: {
        name: eventName,
        params: {
          ...eventValue,
        },
      },
    };
  }
}

export default new FirebaseAnalyticsService();
