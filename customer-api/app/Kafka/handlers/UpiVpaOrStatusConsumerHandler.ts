import Customer from 'App/Models/Customer';
import { KafkaTopic } from '../contract/enum';
import { KafkaTopicHandler } from 'App/Kafka/contract/type/kafka_handler';
import Utils from 'App/Utils/Utils';
import KafkaRetryService from '../KafkaRetryService';
import { UpiStatusEnum } from 'Contracts/enums/OliveUpi';
import { ConsumerRetryMetaType } from 'App/Models/KafkaConsumerRetry';

export type NovioUpiVpaOrStatusParamsType = {
  novioCode: string;
  vpa?: string;
  upiStatus?: UpiStatusEnum;
  isNovioCard?: boolean;
  retryCount?: number;
  meta?: ConsumerRetryMetaType;
};

export class UpiVpaOrStatusConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.UPI.NOVIO_UPI_VPA_OR_STATUS;

  public async errorHandler(error: string, payload: NovioUpiVpaOrStatusParamsType): Promise<void> {
    await KafkaRetryService.recordFailure({
      novioCode: payload.novioCode,
      topic: this.topic,
      payload,
      error,
    });
  }

  public async process(payload: NovioUpiVpaOrStatusParamsType): Promise<boolean> {
    try {
      const customer = await Customer.findOneBy({ code: payload.novioCode });
      if (!customer) {
        throw new Error(`Customer not found for code: ${payload.novioCode}`);
      }
      const hasUpdates = Boolean(payload.vpa || payload.upiStatus || payload.isNovioCard);
      const updateData: Partial<Customer> = {
        isNovioCreditCardOnUpi: customer?.isNovioCreditCardOnUpi ?? Boolean(payload?.isNovioCard),
      };
      if (payload.vpa) {
        updateData.oliveUpiVpa = payload.vpa;
        updateData.isUpiActive = true;
        updateData.meta = {
          ...customer.meta,
          showUpi: 'true',
        };
      }
      if (payload.upiStatus) {
        updateData.upiStatus = payload.upiStatus;
      }
      if (hasUpdates) {
        await Customer.validateUpdate(customer.id, updateData);
      }
      return true;
    } catch (error) {
      await this.errorHandler(Utils.collectionToString(error as Record<string, unknown>), payload);
      return false;
    }
  }
}
