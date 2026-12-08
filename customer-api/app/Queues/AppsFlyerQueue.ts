import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import { EventRequestDataType } from 'App/Libraries/AppsFlyer/Events';
import AppsFlyerQueueLog from 'App/Models/AppsFlyerQueueLog';
import Customer from 'App/Models/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';
import Utils from 'App/Utils/Utils';
import _ from 'lodash';
import { DateTime } from 'luxon';
import { RemarkType } from './SingularQueue';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import AppsFlyerService from '../Libraries/AppsFlyer/index';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export type AppsFlyerQueuePayloadType = { appsFlyerQueueLogId: number };

export type AppsFlyerQueueOptions = {
  step: AppsFlyerEventEnum;
  orderId?: string;
  customerId?: number;
  eventName?: AppsFlyerEventEnum;
  journeyType?: SpenseJourneyTypeEnum;
  fdAmount?: number;
  panValidationStatus?: string;
  failedReason?: string;
  pan?: string;
  dob?: string;
  name?: string;
  retryCount?: number;
  eventCurrency?: string;
  afRevenue?: number;
  apiStatus?: string;
  screenName?: string;
  cardName?: string;
  rejectReason?: string;
  customerType?: string;
  lastApiCalled?: string;
  nextApiToCall?: string;
  iobJourneyType?: string;
  creditCardJourneyType?: string;
  vkycStatus?: string;
  description?: string;
  creditLimit?: number;
};

class AppsFlyerQueue extends BaseKafkaQueue<AppsFlyerQueuePayloadType> {
  protected async storeError({ appsFlyerQueueLogId }: AppsFlyerQueuePayloadType, errorDetails: string): Promise<void> {
    await AppsFlyerQueueLog.validateUpdate(appsFlyerQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
      remark: RemarkType.ERROR,
    });
  }

  public async send(options: AppsFlyerQueueOptions): Promise<void> {
    const appsFlyerQueueLog = await AppsFlyerQueueLog.validateCreate({
      step: options.step,
      params: options,
      retryCount: 0,
      customerId: options.customerId || 0,
    });

    try {
      await this.add({ appsFlyerQueueLogId: appsFlyerQueueLog.id });
    } catch (error) {
      await this.storeError(
        { appsFlyerQueueLogId: appsFlyerQueueLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ appsFlyerQueueLogId }: AppsFlyerQueuePayloadType): Promise<void> {
    try {
      await this.add({ appsFlyerQueueLogId });
    } catch (error) {
      await this.storeError(
        { appsFlyerQueueLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ appsFlyerQueueLogId }: AppsFlyerQueuePayloadType): Promise<boolean> {
    const appsFlyerQueueLog = await AppsFlyerQueueLog.find(appsFlyerQueueLogId);
    if (!appsFlyerQueueLog) {
      return false;
    }
    try {
      if (!appsFlyerQueueLog?.params?.customerId) {
        throw new Error(`Customer ID not found in params`);
      }
      const customer = await Customer.find(appsFlyerQueueLog.params.customerId);
      if (!customer) {
        throw new Error(`Customer not found`);
      }
      const deviceInformation = await CustomerDevice.findOneBy({ customerId: customer.id });
      if (!deviceInformation || !deviceInformation?.appsFlyerId) {
        throw new Error('AppsFlyer ID not found in Customer Device details');
      }

      const lenderId = null;

      let payload: Partial<EventRequestDataType> | null;
      switch (appsFlyerQueueLog.step) {
        case AppsFlyerEventEnum.APF_CUSTOMER_REGISTRATION_COMPLETE:
          payload = await AppsFlyerService.customerRegistrationSuccess({
            customer: customer,
            deviceInformation: deviceInformation,
            journeyType: appsFlyerQueueLog?.params?.journeyType,
          });
          break;
        case AppsFlyerEventEnum.APF_SPENSE_WEBHOOK:
          payload = await AppsFlyerService.handleSpenseWebhook(customer, deviceInformation, appsFlyerQueueLog?.params);
          break;
        case AppsFlyerEventEnum.APF_DCB_SPENSE_WEBHOOK:
          payload = await AppsFlyerService.handleDcbSpenseWebhook(
            customer,
            deviceInformation,
            appsFlyerQueueLog?.params,
          );
          break;
        case AppsFlyerEventEnum.APF_IOB_WEBHOOK:
          payload = await AppsFlyerService.handleIobWebhook(customer, deviceInformation, appsFlyerQueueLog?.params);
          break;
        case AppsFlyerEventEnum.IOB_API:
          payload = await AppsFlyerService.handleIobApiEvent(customer, deviceInformation, appsFlyerQueueLog?.params);
          break;
        case AppsFlyerEventEnum.APF_ONBOARDING_OTP_SUBMIT:
          payload = await AppsFlyerService.handleCustomerOnboardingJourney(
            customer,
            deviceInformation,
            appsFlyerQueueLog?.params,
          );
          break;
        case AppsFlyerEventEnum.APF_ONBOARDING_PI_SCREEN_VALIDATION:
          payload = await AppsFlyerService.handleOnboardingPiScreenValidation(
            customer,
            deviceInformation,
            appsFlyerQueueLog?.params,
          );
          break;
        case AppsFlyerEventEnum.APF_NS_PI_VALIDATION:
          payload = await AppsFlyerService.handleNsPiValidation(customer, deviceInformation, appsFlyerQueueLog?.params);
          break;
        default:
          throw new Error(`${appsFlyerQueueLog.step} step is not in queue`);
      }

      if (!payload) {
        Object.assign(appsFlyerQueueLog, {
          lenderId,
          sent: false,
          sentAt: DateTime.local(),
          error: true,
          remark: RemarkType.MOBILE_DETAILS_NOT_FOUND,
        });
        await appsFlyerQueueLog.save();
        return false;
      }
      payload = this.filterData(payload);
      await AppsFlyerService.uploadEvent(payload, appsFlyerQueueLog?.params?.customerId);

      Object.assign(appsFlyerQueueLog, {
        lenderId,
        sent: true,
        sentAt: DateTime.local(),
        error: false,
        remark: RemarkType.SUCCESS,
      });
      await appsFlyerQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError(
        { appsFlyerQueueLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
      return false;
    }
  }

  private filterData(eventData: Record<string, unknown>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    const keysToRemove = ['mobile', 'phone', 'phonenumber', 'email', 'name'];

    for (const [key, value] of Object.entries(eventData)) {
      if (keysToRemove.includes(key.toLowerCase())) {
        continue;
      }

      if (_.isPlainObject(value)) {
        data[key] = this.filterData(value as Record<string, unknown>);
      } else if (value && _.isArray(value)) {
        data[key] = value.map((item) => (_.isObject(item) ? this.filterData(item as Record<string, unknown>) : item));
      } else {
        data[key] = value;
      }
    }

    return data;
  }
}

export default new AppsFlyerQueue();
