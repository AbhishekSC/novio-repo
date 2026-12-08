import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import FirebaseAnalyticsQueueLog from 'App/Models/FirebaseAnalyticsQueueLog';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { RemarkType } from './SingularQueue';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import FirebaseAnalyticsService from 'App/Libraries/Firebase/Analytics/index';

import _ from 'lodash';
import { LenderEnum } from 'Contracts/enums/Lender';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { UploadEventRequestDataType } from 'App/Libraries/Firebase/Analytics/uploadEvent';
import CustomerDevice from 'App/Models/CustomerDevice';

export type FirebaseAnalyticsQueuePayloadType = { firebaseAnalyticsQueueLogId: number };

export type FirebaseAnalyticsQueueOptions = {
  step: FirebaseAnalyticsEventEnum;
  customerId?: number;
  eventName?: FirebaseAnalyticsEventEnum;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  eventParams?: Record<string, any>;
  retryCount?: number;
  lenderId?: LenderEnum;
  journeyType?: SpenseJourneyTypeEnum;
  onboardingJourneyType?: string;
  screenName?: string;
  webhookData?: Record<string, unknown>;
  name?: string;
};

class FirebaseAnalyticsQueue extends BaseKafkaQueue<FirebaseAnalyticsQueuePayloadType> {
  protected async storeError(
    { firebaseAnalyticsQueueLogId }: FirebaseAnalyticsQueuePayloadType,
    errorDetails: string,
  ): Promise<void> {
    await FirebaseAnalyticsQueueLog.validateUpdate(firebaseAnalyticsQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
      remark: RemarkType.ERROR,
    });
  }

  public async send(options: FirebaseAnalyticsQueueOptions): Promise<void> {
    const firebaseAnalyticsQueueLog = await FirebaseAnalyticsQueueLog.validateCreate({
      step: options.step,
      params: options,
      retryCount: 0,
      customerId: options.customerId || 0,
    });

    try {
      await this.add({ firebaseAnalyticsQueueLogId: firebaseAnalyticsQueueLog.id });
    } catch (error) {
      await this.storeError(
        { firebaseAnalyticsQueueLogId: firebaseAnalyticsQueueLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ firebaseAnalyticsQueueLogId }: FirebaseAnalyticsQueuePayloadType): Promise<void> {
    try {
      await this.add({ firebaseAnalyticsQueueLogId });
    } catch (error) {
      await this.storeError(
        { firebaseAnalyticsQueueLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async process({ firebaseAnalyticsQueueLogId }: FirebaseAnalyticsQueuePayloadType): Promise<boolean> {
    const firebaseAnalyticsQueueLog = await FirebaseAnalyticsQueueLog.find(firebaseAnalyticsQueueLogId);
    if (!firebaseAnalyticsQueueLog) {
      return false;
    }

    try {
      if (!firebaseAnalyticsQueueLog?.params?.customerId) {
        throw new Error('Customer ID not found in params');
      }

      const customer = await Customer.find(firebaseAnalyticsQueueLog.params.customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }
      const deviceInformation = await CustomerDevice.findOneBy({ customerId: customer.id });
      if (!deviceInformation || !deviceInformation?.appInstanceId) {
        throw new Error('Firebase Installation ID not found in Customer Device details');
      }

      let payload: Partial<UploadEventRequestDataType> | null;
      switch (firebaseAnalyticsQueueLog.step) {
        case FirebaseAnalyticsEventEnum.FB_ONBOARDING_OTP_SUBMIT:
          payload = await FirebaseAnalyticsService.handleOnboardingOtpSubmit(
            customer,
            firebaseAnalyticsQueueLog.params,
            deviceInformation,
          );
          break;
        case FirebaseAnalyticsEventEnum.FB_REGISTRATION_COMPLETED:
          payload = await FirebaseAnalyticsService.handleRegistrationCompleted(
            customer,
            firebaseAnalyticsQueueLog.params,
            deviceInformation,
          );
          break;
        case FirebaseAnalyticsEventEnum.FB_SPENSE_WEBHOOK:
          payload = await FirebaseAnalyticsService.handleSpenseWebhook(
            customer,
            firebaseAnalyticsQueueLog?.params,
            deviceInformation,
          );
          break;
        case FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK:
          payload = await FirebaseAnalyticsService.handleDcbSpenseWebhook(
            customer,
            firebaseAnalyticsQueueLog?.params,
            deviceInformation,
          );
          break;
        default:
          throw new Error(`${firebaseAnalyticsQueueLog.step} step is not in queue`);
      }
      if (!payload) {
        Object.assign(firebaseAnalyticsQueueLog, {
          sent: false,
          sentAt: DateTime.local(),
          error: true,
          remark: RemarkType.MOBILE_DETAILS_NOT_FOUND,
        });
        await firebaseAnalyticsQueueLog.save();
        return false;
      }

      payload = this.filterData(payload);

      await FirebaseAnalyticsService.uploadEvent(payload, customer.id, deviceInformation.platform);
      Object.assign(firebaseAnalyticsQueueLog, {
        sent: true,
        sentAt: DateTime.local(),
        error: false,
        remark: RemarkType.SUCCESS,
      });
      await firebaseAnalyticsQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError(
        { firebaseAnalyticsQueueLogId },
        Utils.collectionToString(error.messages || error.message || error),
      );
      return false;
    }
  }

  private filterData(eventData: Record<string, unknown>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    const keysToRemove = ['mobile', 'phone', 'phonenumber', 'email'];

    for (const [key, value] of Object.entries(eventData)) {
      if (keysToRemove.includes(key.toLowerCase())) {
        continue;
      }

      if (_.isPlainObject(value)) {
        data[key] = this.filterData(value as Record<string, unknown>);
      } else if (value && _.isArray(value)) {
        data[key] = value.map((item) => (_.isObject(item) ? this.filterData(item as Record<string, unknown>) : item));
      } else {
        if (!value) {
          delete data[key];
        } else {
          data[key] = value;
        }
      }
    }

    return data;
  }
}

export default new FirebaseAnalyticsQueue();
