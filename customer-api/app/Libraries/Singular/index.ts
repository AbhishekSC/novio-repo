import EventService, { EventRequestDataType } from 'App/Libraries/Singular/Event/index';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Customer from 'App/Models/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import SingularQueueLog from 'App/Models/SingularQueueLog';
import Env from '@ioc:Adonis/Core/Env';
import SingularRequestResponseLog from 'App/Models/SingularRequestResponseLog';
import { SingularEventEnum } from './contract/enums';
import Mobile from 'App/Models/Mobile';
import { SpenseWebookEventAttributeType } from 'Contracts/types/Spense';
import { RegistrationSuccessOptions } from '../CleverTap';
import { DateTime } from 'luxon';
import { AppPlatform } from 'Contracts/enums/Core';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { CustomerOnboardingJourneyTypeEnum } from 'Contracts/enums/Customer';
import { DcbSpenseWebookEventAttributeType } from 'Contracts/types/DcbSpense';
import { SingularQueueOptions } from 'App/Queues/SingularQueue';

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

export enum SingularAppPlatformEnum {
  'ANDROID' = 'Android',
  'IOS' = 'iOS',
  'WEB' = 'Web',
}

export type SingularValuePackPaymentStatusPayloadType = {
  orderId?: string;
  customerId: number;
  customerValuePackId?: number;
};
class SingularService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async uploadEvent(payload: any, customerId: number): Promise<ResponseType> {
    const code = MonitoringCode.SINGULAR_UPLOAD_EVENT;
    try {
      const eventService = new EventService();
      const eventResponse = await eventService.call(payload);
      await SingularRequestResponseLog.create({
        step: payload.eventName,
        customerId,
        request: payload,
        ...eventResponse,
      });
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

  public async handlePurchasedBrandPack(singularQueueLogId: number): Promise<EventRequestDataType | null> {
    try {
      const singularQueueLog = await SingularQueueLog.find(singularQueueLogId);
      const customer = await Customer.find(singularQueueLog?.params.customerId);
      if (!customer || !singularQueueLog) {
        return null;
      }
      const deviceInformation = await CustomerDevice.findOneBy({ customerId: customer.id });
      if (!deviceInformation && !customer.meta?.webDeviceId) {
        throw new Error('Customer Device details not found');
      }

      const valuePack = await PaymentTransaction.findOneBy({ orderId: singularQueueLog.params.orderId });

      const repeatPurchased = await CustomerValuePack.query()
        .where({ customerId: customer.id, valuePackId: valuePack?.valuePackId })
        .orderBy(CustomerValuePack.queryColumn('createdAt'), 'desc')
        .first();

      const eventData = {
        customer_id: customer.code,
        revenue: valuePack?.meta.valuePack?.buyForAmount,
        repeat_purchase: repeatPurchased ? 'Yes' : 'No',
        merchant_transaction_id: valuePack?.orderId,
        value_pack_name: valuePack?.meta?.valuePack?.name,
      };

      return {
        eventName: singularQueueLog?.step,
        platform: deviceInformation ? SingularAppPlatformEnum[deviceInformation.platform] : SingularAppPlatformEnum.WEB,
        bundleId: Env.get('SINGULAR_BUNDLE_ID'),
        iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        androidSetId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidSetId : undefined,
        webDeviceId: !deviceInformation ? customer.meta.webDeviceId : undefined,
        androidId:
          deviceInformation?.platform === AppPlatform.ANDROID && !deviceInformation.androidSetId
            ? deviceInformation.androidId
            : undefined,
        version:
          deviceInformation?.deviceInfo?.osVersion !== undefined
            ? String(deviceInformation.deviceInfo.osVersion)
            : undefined,
        eventData,
        customUserId: customer.code,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleValuePackPayment({
    orderId,
    customerId,
    customerValuePackId,
  }: SingularValuePackPaymentStatusPayloadType): Promise<EventRequestDataType> {
    try {
      const eventName = SingularEventEnum.SNG_VALUE_PACK_PAYMENT;
      const customer = await Customer.findOneBy({ id: customerId });
      const deviceInformation = await CustomerDevice.findOneBy({ customerId: customerId });
      if (!deviceInformation && !customer?.meta?.webDeviceId) {
        throw new Error('Customer Device details not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      let eventData: Record<string, unknown>;
      if (orderId) {
        const valuePack = await PaymentTransaction.findOneBy({ orderId: orderId });
        eventData = {
          Phone: `+91${mobile?.mobile}`,
          Name: customer?.fullName,
          value_pack_name: valuePack?.meta?.valuePack?.name,
          value_pack_amount: valuePack?.meta?.valuePack?.buyForAmount,
          payment_status: valuePack?.transactionStatus,
          customer_id: customer?.code,
          merchant_transaction_id: valuePack?.orderId,
        };
      } else {
        const valuePack = await CustomerValuePack.findOneBy({ id: customerValuePackId });
        eventData = {
          Phone: `+91${mobile?.mobile}`,
          Name: customer?.fullName,
          value_pack_name: valuePack?.valuePack?.name,
          value_pack_amount: valuePack?.meta?.isComplementary ? 0 : valuePack?.price,
          payment_status: valuePack?.transactionStatus,
          customer_id: customer?.code,
        };
      }

      return {
        eventName,
        platform: deviceInformation ? SingularAppPlatformEnum[deviceInformation.platform] : SingularAppPlatformEnum.WEB,
        bundleId: Env.get('SINGULAR_BUNDLE_ID'),
        iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        androidSetId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidSetId : undefined,
        webDeviceId: !deviceInformation ? customer?.meta?.webDeviceId : undefined,
        androidId:
          deviceInformation?.platform === AppPlatform.ANDROID && !deviceInformation.androidSetId
            ? deviceInformation.androidId
            : undefined,
        version:
          deviceInformation?.deviceInfo?.osVersion !== undefined
            ? String(deviceInformation.deviceInfo.osVersion)
            : undefined,
        eventData,
        customUserId: customer?.code,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleSpenseWebhook({
    eventName,
    customerId,
    webhookName,
    webhookData,
  }: {
    eventName: SingularEventEnum;
    customerId: number;
    webhookName: string;
    webhookData: SpenseWebookEventAttributeType;
  }): Promise<EventRequestDataType> {
    const customer = await Customer.findOneBy({ id: customerId });
    const mobile = await Mobile.findOneBy({ customerId });
    const deviceInformation = await CustomerDevice.findOneBy({ customerId });
    if (!deviceInformation && !customer?.meta?.webDeviceId) {
      throw new Error('Customer Device details not found');
    }
    await customer?.load('customerSbmLeadDetails');

    if (!eventName) {
      throw new Error('Event Name Not Found');
    }
    if (!customer || !mobile) {
      throw new Error('Customer Not Found');
    }

    const eventData = Object.assign(
      {
        card_variant_name: 'SBM novio Credit Card',
        lead_id: customer.customerSbmLeadDetails.credilioLeadId,
        customer_id: customer.code,
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        webhookName,
      },
      webhookData,
    );

    return {
      eventName,
      platform: deviceInformation ? SingularAppPlatformEnum[deviceInformation.platform] : SingularAppPlatformEnum.WEB,
      bundleId: Env.get('SINGULAR_BUNDLE_ID'),
      iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
      androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
      androidSetId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidSetId : undefined,
      webDeviceId: !deviceInformation ? customer?.meta?.webDeviceId : undefined,
      androidId:
        deviceInformation?.platform === AppPlatform.ANDROID && !deviceInformation.androidSetId
          ? deviceInformation.androidId
          : undefined,
      version:
        deviceInformation?.deviceInfo?.osVersion !== undefined
          ? String(deviceInformation.deviceInfo.osVersion)
          : undefined,
      eventData,
      globalProperties: {
        CLEVERTAPID: customer.code,
      },
      customUserId: customer?.code,
      customerType: customer.meta?.sbmSingularCustomerType,
    };
  }

  public async handleDcbSpenseWebhook({
    eventName,
    customerId,
    webhookName,
    webhookData,
  }: {
    eventName: SingularEventEnum;
    customerId: number;
    webhookName: string;
    webhookData: DcbSpenseWebookEventAttributeType;
  }): Promise<EventRequestDataType> {
    const customer = await Customer.findOneBy({ id: customerId });
    const mobile = await Mobile.findOneBy({ customerId });
    const deviceInformation = await CustomerDevice.findOneBy({ customerId });
    if (!deviceInformation && !customer?.meta?.webDeviceId) {
      throw new Error('Customer Device details not found');
    }
    await customer?.load('customerDcbLeadDetails');

    if (!eventName) {
      throw new Error('Event Name Not Found');
    }
    if (!customer || !mobile) {
      throw new Error('Customer Not Found');
    }

    const eventData = Object.assign(
      {
        card_variant_name: 'DCB Credilio Credit Card',
        lead_id: customer.customerDcbLeadDetails?.credilioLeadId,
        customer_id: customer.code,
        Phone: `+91${mobile.mobile}`,
        Name: customer.fullName,
        webhookName,
      },
      webhookData,
    );

    return {
      eventName,
      platform: deviceInformation ? SingularAppPlatformEnum[deviceInformation.platform] : SingularAppPlatformEnum.WEB,
      bundleId: Env.get('SINGULAR_BUNDLE_ID'),
      iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
      androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
      androidSetId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidSetId : undefined,
      webDeviceId: !deviceInformation ? customer?.meta?.webDeviceId : undefined,
      androidId:
        deviceInformation?.platform === AppPlatform.ANDROID && !deviceInformation.androidSetId
          ? deviceInformation.androidId
          : undefined,
      version:
        deviceInformation?.deviceInfo?.osVersion !== undefined
          ? String(deviceInformation.deviceInfo.osVersion)
          : undefined,
      eventData,
      globalProperties: {
        CLEVERTAPID: customer.code,
      },
      customUserId: customer?.code,
      customerType: customer.meta?.sbmSingularCustomerType,
    };
  }

  public async customerRegistrationSuccess({
    customerId,
    journeyType,
  }: RegistrationSuccessOptions): Promise<EventRequestDataType> {
    try {
      const eventName = SingularEventEnum.SNG_CUSTOMER_REGISTRATION_COMPLETE;
      const deviceInformation = await CustomerDevice.findOneBy({ customerId });

      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      if (!deviceInformation && !customer.meta?.webDeviceId) {
        throw new Error('Customer Device details not found');
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const birthDate = customer.birthDate ? DateTime.fromISO(String(customer.birthDate)) : null;
      const age = birthDate ? Math.floor(DateTime.now().diff(birthDate, 'years').years) : 'NA';

      const eventData = {
        customer_id: customer.code,
        phoneNumber: `+91${mobile.mobile}`,
        Name: customer.fullName,
        age,
        Phone: `+91${mobile?.mobile}`,
        journeyType: journeyType || null,
      };

      return {
        eventName,
        platform: deviceInformation ? SingularAppPlatformEnum[deviceInformation.platform] : SingularAppPlatformEnum.WEB,
        bundleId: Env.get('SINGULAR_BUNDLE_ID'),
        iosVendorId: deviceInformation?.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        androidSetId: deviceInformation?.platform === AppPlatform.ANDROID ? deviceInformation.androidSetId : undefined,
        webDeviceId: !deviceInformation ? customer?.meta?.webDeviceId : undefined,
        androidId:
          deviceInformation?.platform === AppPlatform.ANDROID && !deviceInformation.androidSetId
            ? deviceInformation.androidId
            : undefined,
        version:
          deviceInformation?.deviceInfo?.osVersion !== undefined
            ? String(deviceInformation.deviceInfo.osVersion)
            : undefined,
        eventData,
        globalProperties: {
          CLEVERTAPID: customer.code,
        },
        customUserId: customer?.code,
        customerType: customer.meta?.sbmSingularCustomerType,
      };
    } catch (error) {
      throw error;
    }
  }

  public async handleCustomerOnboardingJourney({
    customerId,
    step,
    screenName,
    onboardingJourneyType,
  }: {
    customerId: number;
    step: string;
    screenName: string;
    onboardingJourneyType: CustomerOnboardingJourneyTypeEnum | string;
  }): Promise<EventRequestDataType> {
    try {
      const eventName = step;
      const deviceInformation = await CustomerDevice.findOneBy({ customerId });
      if (!deviceInformation) {
        throw new Error('Customer Device details not found');
      }

      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new Error(`Customer not found`);
      }

      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!mobile) {
        throw new Error(`Mobile not found`);
      }

      const eventData = {
        customer_id: customer.code,
        phone_number: `+91${mobile.mobile}`,
        customer_name: customer.fullName || '',
        Phone: `+91${mobile.mobile}`,
        screen_name: screenName,
        onboarding_journey_type: onboardingJourneyType,
      };

      return {
        eventName,
        platform: SingularAppPlatformEnum[deviceInformation.platform],
        bundleId: Env.get('SINGULAR_BUNDLE_ID'),
        iosVendorId: deviceInformation.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        androidSetId: deviceInformation.platform === AppPlatform.ANDROID ? deviceInformation.androidSetId : undefined,
        androidId:
          deviceInformation.platform === AppPlatform.ANDROID && !deviceInformation.androidSetId
            ? deviceInformation.androidId
            : undefined,
        version: String(deviceInformation.deviceInfo?.osVersion),
        eventData,
        globalProperties: {
          CLEVERTAPID: customer.code,
        },
        customUserId: customer?.code,
      };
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
  }: SingularQueueOptions): Promise<EventRequestDataType> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      const mobile = await Mobile.findOneBy({ customerId: customerId });
      if (!customer || !mobile) {
        throw new Error('Customer Not Found');
      }
      const deviceInformation = await CustomerDevice.findOneBy({ customerId });
      if (!deviceInformation) {
        throw new Error('Customer Device details not found');
      }
      const eventData = {
        customer_id: customer.code,
        Phone: `+91${mobile.mobile}`,
        status,
      };
      return {
        eventData,
        platform: SingularAppPlatformEnum[deviceInformation.platform],
        bundleId: Env.get('SINGULAR_BUNDLE_ID'),
        eventName: step,
        deeplinkType,
        yesEligible,
        appliedForYesBank,
        sbmEligible,
        iosVendorId: deviceInformation.platform === AppPlatform.IOS ? deviceInformation.deviceId : undefined,
        androidAdvId: deviceInformation.platform === AppPlatform.ANDROID ? deviceInformation.androidAdvId : undefined,
        androidSetId: deviceInformation.platform === AppPlatform.ANDROID ? deviceInformation.androidSetId : undefined,
        androidId:
          deviceInformation.platform === AppPlatform.ANDROID && !deviceInformation.androidSetId
            ? deviceInformation.androidId
            : undefined,
        version: String(deviceInformation.deviceInfo?.osVersion),

        customUserId: customer.code,
      };
    } catch (error) {
      throw error;
    }
  }
}

export default new SingularService();
