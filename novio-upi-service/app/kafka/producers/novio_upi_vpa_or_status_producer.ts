import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { type UpiStatusEnum } from '#contracts/enums/upi';
import { BaseKafkaProducer } from '#producers/base_kafka_producer';
import MonitoringService from '#services/monitoring_service';

export type NovioUpiVpaOrStatusParamsType = {
  novioCode: string;
  vpa?: string;
  upiStatus?: UpiStatusEnum;
};

class NovioUpiVpaOrStatusProducer extends BaseKafkaProducer {
  protected get topics(): string[] {
    return [KafkaTopic.UPI.NOVIO_UPI_VPA_OR_STATUS];
  }

  private async storeError(error: unknown, options: NovioUpiVpaOrStatusParamsType): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.NOVIO_UPI_SERVICE,
      error: error,
      responseTime: 0,
      status: 'error',
      novioCode: options?.novioCode || '',
      payload: options,
      response: {},
    });
  }

  public async send(options: NovioUpiVpaOrStatusParamsType): Promise<void> {
    try {
      await this.publish(KafkaTopic.UPI.NOVIO_UPI_VPA_OR_STATUS, options);
    } catch (error) {
      await this.storeError(error, options);
    }
  }

  public async retry(options: NovioUpiVpaOrStatusParamsType): Promise<void> {
    await this.send(options);
  }
}

export default new NovioUpiVpaOrStatusProducer();
