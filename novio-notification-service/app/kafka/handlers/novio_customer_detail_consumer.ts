import { KafkaTopic } from '#contracts/enums/kafka_topic';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import CustomerDeviceDetail from '#models/customer_device_detail';
import ConsumerRetry, { type ConsumerRetryMetaType } from '#models/consumer_retry';
import MonitoringService from '#services/monitoring_service';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import { DateTime } from 'luxon';

export type NovioCustomerDetailPayloadType = Partial<{
  mobile: number;
  deviceInfo: {
    platform?: string;
    deviceId?: string;
    token: string;
    appVersion?: string;
    osVersion?: string;
  };
  fullName: string;
  cardSummary: Partial<{
    sbmStatus: string;
    sbmCardNUmber: string;
    dcbStatus: string;
    dcbCardNUmber: string;
    iobStatus: string;
    iobCardNUmber: string;
    yesBankStatus: string;
    yesBankCardNUmber: string;
  }>;
  retryCount: number;
  nextRetryAt: number;
  meta: ConsumerRetryMetaType;
}> & {
  novioCode: string;
};

export class NovioCustomerDetailConsumerHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.NOVIO_CUSTOMER_DETAILS;

  private async errorHandler(error: unknown, payload: NovioCustomerDetailPayloadType): Promise<void> {
    MonitoringService.logMetric({
      code: MonitoringCode.NOVIO_NOTIFICATION_SERVICE,
      error: error,
      responseTime: 0,
      status: 'error',
      novioCode: payload?.novioCode || '',
      payload: payload,
      response: {},
    });

    await this.saveRetryRecord(error, payload);
  }

  private async saveRetryRecord(error: unknown, data: NovioCustomerDetailPayloadType): Promise<void> {
    const { meta, nextRetryAt, retryCount, ...payload } = data;

    const errorDetail = error instanceof Error ? error.message : String(error);
    const retryAt = nextRetryAt ? DateTime.fromMillis(nextRetryAt) : DateTime.now();

    const previousErrors = meta?.errors ?? [];

    const metaDetail: ConsumerRetryMetaType = {
      errors: [
        ...previousErrors,
        {
          errorDetail,
          retryCount: retryCount ?? 0,
          errorAt: DateTime.now(),
        },
      ],
    };

    await ConsumerRetry.validateCreate({
      novioCode: payload.novioCode,
      payload: payload as unknown as Record<string, unknown>,
      topic: this.topic,
      error: true,
      errorDetail,
      retryCount,
      nextRetryAt: retryAt,
      meta: metaDetail,
    });
  }

  public async process(payload: NovioCustomerDetailPayloadType): Promise<boolean> {
    try {
      const { deviceId, token, platform, appVersion, osVersion } = payload.deviceInfo || {};
      const createUpdatePayload = {
        deviceId,
        token,
        platform,
        appVersion,
        osVersion,
        novioCode: payload.novioCode,
      };

      const customerDeviceDetail = await CustomerDeviceDetail.findOne({
        novioCode: payload.novioCode,
      });
      if (customerDeviceDetail) {
        await CustomerDeviceDetail.validateUpdate(customerDeviceDetail.id, {
          deviceId,
          token,
          platform,
          appVersion,
          osVersion,
        });
      } else {
        await CustomerDeviceDetail.validateCreate(createUpdatePayload);
      }
      return true;
    } catch (error) {
      await this.errorHandler(error, payload);
      return false;
    }
  }
}
