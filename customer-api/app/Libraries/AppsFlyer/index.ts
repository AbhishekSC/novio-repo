import EventService, { EventRequestDataType } from 'App/Libraries/AppsFlyer/Events';
import Customer from 'App/Models/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';
import AppsFlyerRequestResponseLog from 'App/Models/AppsFlyerRequestResponseLog';
import { AppsFlyerAppPlatformEnum, AppsFlyerEventEnum } from './contract/enums';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import { DateTime } from 'luxon';
import { AppPlatform } from 'Contracts/enums/Core';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { CustomerOnboardingJourneyTypeEnum } from 'Contracts/enums/Customer';
import { DcbSpenseWebookEventAttributeType } from 'Contracts/types/DcbSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import { LenderEnum } from 'Contracts/enums/Lender';

type ResponseType = {
  requestRaw: string;
  responseRaw: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response?: Record<string, any>;
};

export type PurchasedBrandPackDetailsPayloadType = {
  orderId?: string;
  customerId?: number;
};

export type ValuePackPaymentStatusPayloadType = {
  orderId?: string;
  customerId: number;
  customerValuePackId?: number;
};

class AppsFlyerService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async uploadEvent(payload: any, customerId: number): Promise<ResponseType> {
    const code = MonitoringCode.APPS_FLYER_UPLOAD_EVENT;
    try {
      const eventService = new EventService();
      const eventResponse = await eventService.call(payload);

      await AppsFlyerRequestResponseLog.create({
        step: payload.eventName,
        customerId,
        request: payload,
        ...eventResponse,
      });

      if (!eventResponse.response?.success) {
        throw new Error(`AppsFlyer Event Upload Failed: ${eventResponse.responseRaw}`);
      }

      MonitoringService.logMetric({
        code,
        responseTime: eventResponse.responseTime,
        status: 'success',
      });
      return eventResponse;
    } catch (error) {
      MonitoringService.logMetric({ code, status: 'error', error: {} });
      throw new Error(error);
    }
  }

  public async handleSpenseWebhook(
    customer: Customer,
    deviceInformation: CustomerDevice,
    {
      eventName,
      webhookName,
      webhookData,
      fdAmount,
      afRevenue,
      eventCurrency,
    }: {
      eventName: AppsFlyerEventEnum;
      webhookName: string;
      webhookData: SpenseWebookEventAttributeType;
      fdAmount?: number;
      afRevenue?: number;
      eventCurrency?: string;
    },
  ): Promise<EventRequestDataType> {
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
    const eventValue = Object.assign(
      {
        card_variant_name: 'SBM novio Credit Card',
        lead_id: customer.customerSbmLeadDetails?.credilioLeadId,
        customer_id: customer.code,
        Name: customer.fullName,
        webhookName,
        ...haveFdAmount,
      },
      webhookData,
    );

    return {
      eventName,
      platform: deviceInformation ? AppsFlyerAppPlatformEnum[deviceInformation.platform] : AppsFlyerAppPlatformEnum.WEB,
      iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
      androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
      eventValue,
      customerUserId: customer?.code,
      appsFlyerId: deviceInformation?.appsFlyerId,
      ...(eventCurrency && { eventCurrency }),
    };
  }

  public async customerRegistrationSuccess({
    customer,
    deviceInformation,
    journeyType,
  }: {
    customer: Customer;
    deviceInformation: CustomerDevice;
    journeyType: SpenseJourneyTypeEnum;
  }): Promise<EventRequestDataType> {
    try {
      const eventName = AppsFlyerEventEnum.APF_CUSTOMER_REGISTRATION_COMPLETE;

      const birthDate = customer.birthDate ? DateTime.fromISO(String(customer.birthDate)) : null;
      const age = birthDate ? Math.floor(DateTime.now().diff(birthDate, 'years').years) : 'NA';

      const eventValue = {
        customer_id: customer.code,
        Name: customer.fullName,
        age,
        journeyType: journeyType || null,
        unification_variation: customer.securedCardVariation,
      };

      return {
        eventName,
        platform: deviceInformation
          ? AppsFlyerAppPlatformEnum[deviceInformation.platform]
          : AppsFlyerAppPlatformEnum.WEB,
        iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        eventValue,
        customerUserId: customer?.code,
        appsFlyerId: deviceInformation?.appsFlyerId,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleCustomerOnboardingJourney(
    customer: Customer,
    deviceInformation: CustomerDevice,
    {
      step,
      screenName,
      onboardingJourneyType,
    }: {
      step: string;
      screenName: string;
      onboardingJourneyType: CustomerOnboardingJourneyTypeEnum | string;
    },
  ): Promise<EventRequestDataType> {
    try {
      const eventName = step;

      const eventValue = {
        customer_id: customer.code,
        Name: customer.fullName || '',
        screen_name: screenName,
        onboarding_journey_type: onboardingJourneyType,
      };

      return {
        eventName,
        platform: AppsFlyerAppPlatformEnum[deviceInformation.platform],
        iosVendorId: deviceInformation.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        eventValue,
        customerUserId: customer?.code,
        appsFlyerId: deviceInformation?.appsFlyerId,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleOnboardingPiScreenValidation(
    customer: Customer,
    deviceInformation: CustomerDevice,
    {
      step,
      panValidationStatus,
      failedReason,
      name,
      retryCount,
    }: {
      step: string;
      panValidationStatus?: string;
      failedReason?: string;
      name?: string;
      retryCount?: number;
    },
  ): Promise<EventRequestDataType> {
    try {
      const eventName = step;

      const eventValue = {
        customer_id: customer.code,
        Name: name || customer.fullName || '',
        screen_name: 'onboarding_pi_screen',
        status: panValidationStatus,
        ...(failedReason ? { failed_reason: failedReason } : {}),
        retry_count: retryCount || 0,
      };

      return {
        eventName,
        platform: AppsFlyerAppPlatformEnum[deviceInformation.platform],
        iosVendorId: deviceInformation.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        eventValue,
        customerUserId: customer?.code,
        appsFlyerId: deviceInformation?.appsFlyerId,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleNsPiValidation(
    customer: Customer,
    deviceInformation: CustomerDevice,
    {
      step,
      panValidationStatus,
      failedReason,
      name,
      retryCount,
    }: {
      step: string;
      panValidationStatus?: string;
      failedReason?: string;
      name?: string;
      retryCount?: number;
    },
  ): Promise<EventRequestDataType> {
    try {
      const eventName = step;

      const eventValue = {
        customer_id: customer.code,
        Name: name || customer.fullName || '',
        screen_name: 'Personal Info Validation',
        status: panValidationStatus,
        ...(failedReason ? { failed_reason: failedReason } : {}),
        retry_count: retryCount || 0,
      };

      return {
        eventName,
        platform: AppsFlyerAppPlatformEnum[deviceInformation.platform],
        iosVendorId: deviceInformation.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        eventValue,
        customerUserId: customer?.code,
        appsFlyerId: deviceInformation?.appsFlyerId,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleDcbSpenseWebhook(
    customer: Customer,
    deviceInformation: CustomerDevice,
    {
      eventName,
      webhookName,
      webhookData,
      afRevenue,
      eventCurrency,
    }: {
      eventName: AppsFlyerEventEnum;
      webhookName: string;
      webhookData: DcbSpenseWebookEventAttributeType;
      afRevenue?: number;
      eventCurrency?: string;
    },
  ): Promise<EventRequestDataType> {
    await customer?.load('customerDcbLeadDetails');

    if (!eventName) {
      throw new Error('Event Name Not Found');
    }

    const eventValue = Object.assign(
      {
        card_variant_name: 'DCB Credilio Credit Card',
        lead_id: customer.customerDcbLeadDetails?.credilioLeadId,
        customer_id: customer.code,
        Name: customer.fullName,
        webhookName,
        ...(afRevenue ? { af_revenue: afRevenue } : {}),
      },
      webhookData,
    );

    return {
      eventName,
      platform: deviceInformation ? AppsFlyerAppPlatformEnum[deviceInformation.platform] : AppsFlyerAppPlatformEnum.WEB,
      iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
      androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
      eventValue,
      customerUserId: customer?.code,
      appsFlyerId: deviceInformation?.appsFlyerId,
      ...(eventCurrency ? { eventCurrency } : {}),
    };
  }

  public async handleIobWebhook(
    customer: Customer,
    deviceInformation: CustomerDevice,
    {
      eventName,
      webhookName,
      webhookData,
      afRevenue,
      eventCurrency,
    }: {
      eventName: AppsFlyerEventEnum;
      webhookName: string;
      webhookData: Record<string, unknown>;
      afRevenue?: number;
      eventCurrency?: string;
    },
  ): Promise<EventRequestDataType> {
    if (!eventName) {
      throw new Error('Event Name Not Found');
    }

    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    const eventValue = Object.assign(
      {
        card_variant_name: 'IOB novio Credit Card',
        lead_id: iobCustomerDetail?.credilioLeadId,
        customer_id: customer.code,
        Name: customer.fullName,
        webhookName,
        ...(afRevenue ? { af_revenue: afRevenue } : {}),
      },
      webhookData,
    );

    return {
      eventName,
      platform: deviceInformation ? AppsFlyerAppPlatformEnum[deviceInformation.platform] : AppsFlyerAppPlatformEnum.WEB,
      iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
      androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
      eventValue,
      customerUserId: customer?.code,
      appsFlyerId: deviceInformation?.appsFlyerId,
      ...(eventCurrency ? { eventCurrency } : {}),
    };
  }

  public async handleIobApiEvent(
    customer: Customer,
    deviceInformation: CustomerDevice,
    {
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
    }: {
      eventName?: string;
      cardName?: string;
      fdAmount?: number;
      screenName?: string;
      apiStatus?: string;
      failedReason?: string;
      rejectReason?: string;
      retryCount?: number;
      customerType?: string;
      lastApiCalled?: string;
      nextApiToCall?: string;
      iobJourneyType?: string;
      creditCardJourneyType?: string;
      vkycStatus?: string;
      description?: string;
      creditLimit?: number;
    },
  ): Promise<EventRequestDataType> {
    if (!eventName) {
      throw new Error('Event Name Not Found');
    }

    const eventValue = {
      lender_name: LenderEnum.IOB_NOVIO,
      customer_id: customer.code,
      ...(cardName ? { card_name: cardName } : {}),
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
      ...(rejectReason ? { reject_reason: rejectReason } : {}),
      ...(creditLimit !== undefined ? { credit_limit: creditLimit } : {}),
    };

    return {
      eventName,
      platform: deviceInformation ? AppsFlyerAppPlatformEnum[deviceInformation.platform] : AppsFlyerAppPlatformEnum.WEB,
      iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
      androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
      eventValue,
      customerUserId: customer?.code,
      appsFlyerId: deviceInformation?.appsFlyerId,
    };
  }
}

export default new AppsFlyerService();
