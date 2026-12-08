import { DateTime } from 'luxon';
import _ from 'lodash';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import { EventRequestDataType } from 'App/Libraries/Singular/Event/index';
import SingularService from '../Libraries/Singular/index';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import SingularQueueLog from 'App/Models/SingularQueueLog';
import Utils from 'App/Utils/Utils';
import CustomerDevice from 'App/Models/CustomerDevice';
import Customer from 'App/Models/Customer';
import { randomUUID } from 'crypto';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export type SingularQueuePayloadType = { singularQueueLogId: number };

export enum RemarkType {
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
  MOBILE_DETAILS_NOT_FOUND = 'MOBILE_DETAILS_NOT_FOUND',
  DEVICE_DETAILS_NOT_FOUND = 'DEVICE_DETAILS_NOT_FOUND',
}

export type SingularQueueOptions = {
  step: SingularEventEnum;
  orderId?: string;
  customerId?: number;
  eventName?: SingularEventEnum;
  journeyType?: SpenseJourneyTypeEnum;
  status?: boolean;
  deeplinkType?: string;
  yesEligible?: boolean;
  sbmEligible?: boolean;
  appliedForYesBank?: boolean;
};

class SingularQueue extends BaseKafkaQueue<SingularQueuePayloadType> {
  protected async storeError({ singularQueueLogId }: SingularQueuePayloadType, errorDetails: string): Promise<void> {
    await SingularQueueLog.validateUpdate(singularQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
      remark: RemarkType.ERROR,
    });
  }

  public async send(options: SingularQueueOptions): Promise<void> {
    const singularQueueLog = await SingularQueueLog.validateCreate({
      step: options.step,
      params: options,
      retryCount: 0,
    });

    try {
      await this.add({ singularQueueLogId: singularQueueLog.id });
    } catch (error) {
      await this.storeError(
        { singularQueueLogId: singularQueueLog.id },
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
  }

  public async retry({ singularQueueLogId }: SingularQueuePayloadType): Promise<void> {
    try {
      await this.add({ singularQueueLogId });
    } catch (error) {
      await this.storeError({ singularQueueLogId }, Utils.collectionToString(error.messages || error.message || error));
    }
  }

  public async process({ singularQueueLogId }: SingularQueuePayloadType): Promise<boolean> {
    const singularQueueLog = await SingularQueueLog.find(singularQueueLogId);
    if (!singularQueueLog) {
      return false;
    }
    try {
      if (singularQueueLog?.params?.customerId) {
        const customer = await Customer.find(singularQueueLog.params.customerId);
        if (customer) {
          const deviceInformation = await CustomerDevice.findOneBy({ customerId: customer.id });
          if (!deviceInformation && !customer.meta?.webDeviceId) {
            const meta = Object.assign({}, customer.meta, { webDeviceId: randomUUID() });
            await Customer.validateUpdate(customer.id, { meta });
          }
        }
      }

      let payload: Partial<EventRequestDataType> | null;
      switch (singularQueueLog.step) {
        case SingularEventEnum.SNG_PURCHASED_BRAND_PACK_DETAILS:
          payload = await SingularService.handlePurchasedBrandPack(singularQueueLogId);
          break;
        case SingularEventEnum.SNG_VALUE_PACK_PAYMENT:
          payload = await SingularService.handleValuePackPayment(singularQueueLog.params);
          break;
        case SingularEventEnum.SNG_CUSTOMER_REGISTRATION_COMPLETE:
          payload = await SingularService.customerRegistrationSuccess(singularQueueLog.params);
          break;
        case SingularEventEnum.SNG_SPENSE_WEBHOOK:
          payload = await SingularService.handleSpenseWebhook(singularQueueLog.params);
          break;
        case SingularEventEnum.SNG_DCB_SPENSE_WEBHOOK:
          payload = await SingularService.handleDcbSpenseWebhook(singularQueueLog.params);
          break;
        case SingularEventEnum.ONBOARDING_CONTINUE:
        case SingularEventEnum.ONBOARDING_OTP_SUBMIT:
          payload = await SingularService.handleCustomerOnboardingJourney(singularQueueLog.params);
          break;
        case SingularEventEnum.YES_ELIGIBLE:
        case SingularEventEnum.SBM_ELIGIBLE:
        case SingularEventEnum.BUREAU_CHECK:
          payload = await SingularService.handleEligibilityStatus(singularQueueLog.params);
          break;
        default:
          throw new Error(`${singularQueueLog.step} step is not in queue`);
      }

      if (!payload) {
        Object.assign(singularQueueLog, {
          sent: false,
          sentAt: DateTime.local(),
          error: true,
          remark: RemarkType.MOBILE_DETAILS_NOT_FOUND,
        });
        await singularQueueLog.save();
        return false;
      }
      payload = this.filterData(payload);
      await SingularService.uploadEvent(payload, singularQueueLog?.params?.customerId);

      Object.assign(singularQueueLog, {
        sent: true,
        sentAt: DateTime.local(),
        error: false,
        remark: RemarkType.SUCCESS,
      });
      await singularQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError({ singularQueueLogId }, Utils.collectionToString(error.messages || error.message || error));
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
export default new SingularQueue();
