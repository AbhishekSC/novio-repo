import { KafkaTopic } from '#contracts/enums/kafka_topic';
import CommonHelper from '#helpers/common';
import UpiWebhookLog from '#models/upi_webhook_log';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import { DateTime } from 'luxon';

export type UpiWebhookParamsType = {
  id: string;
};

class UpiWebhookProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.UPI.NOVIO_UPI_WEBHOOK_LOGS];
  }

  private async storeError(error: unknown, options: UpiWebhookParamsType): Promise<void> {
    const errorMessage = CommonHelper.collectionToString(error);
    await UpiWebhookLog.validateUpdate(options.id, {
      error: true,
      errorAt: DateTime.now(),
      errorDetails: errorMessage,
    });
  }

  public async send(options: UpiWebhookParamsType): Promise<void> {
    try {
      await this.publish(KafkaTopic.UPI.NOVIO_UPI_WEBHOOK_LOGS, options);
    } catch (error) {
      await this.storeError(error, options);
      throw error;
    }
  }

  public async retry(options: UpiWebhookParamsType): Promise<void> {
    await this.send(options);
  }
}

export default new UpiWebhookProducer();
