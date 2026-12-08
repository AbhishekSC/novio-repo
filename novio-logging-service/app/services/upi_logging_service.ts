import { DateTime } from 'luxon';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { ServiceEnum } from '#contracts/enums/service';
import { KafkaMessageFailureReasonEnum } from '#contracts/enums/kafka';
import { MonitoringCode } from '#contracts/enums/logger';
import { LOG_MAX_RETRIES } from '#contracts/constants/constants';
import UpiServiceLog from '#models/clickhouse/upi_service_log';
import { ClickhouseService } from '#services/clickhouse_service';
import MonitoringService from '#services/monitoring_service';
import { upiServiceLogValidator } from '#validators/services/upi_service_log_validator';
import { type KafkaLogPayload } from '#types/core';
import DlqProducer from '#producers/dlq_producer';

class UpiLoggingService {
  public async insertLog(rawPayload: KafkaLogPayload, topic: string = KafkaTopicEnum.NovioLogging): Promise<boolean> {
    // 1. Validation
    let data: KafkaLogPayload;
    try {
      const upiValidateData = await upiServiceLogValidator.validate(rawPayload);
      data = upiValidateData as KafkaLogPayload;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.handleValidationFailure({ topic, error: message, rawPayload });
      return false;
    }

    // 2. Transformation
    const row = UpiServiceLog.toServiceLogClickhouseRow(data);

    // 3. Insertion
    const inserted = await ClickhouseService.insertWithRetry(UpiServiceLog, row, topic);

    if (!inserted) {
      await this.handleInsertionFailure({
        topic,
        error: `Failed to insert into ${UpiServiceLog.name} after ${LOG_MAX_RETRIES} retries`,
        rawPayload,
      });
      return false;
    }

    return true;
  }

  private async handleValidationFailure({
    topic,
    error,
    rawPayload,
  }: {
    topic: string;
    error: string;
    rawPayload: KafkaLogPayload;
  }): Promise<void> {
    await MonitoringService.logMetric({
      code: MonitoringCode.LOG_VALIDATION_FAILURE,
      status: 'error',
      service: ServiceEnum.UpiService,
      eventId: rawPayload.eventId,
      topic,
      error: { message: error },
      payload: rawPayload,
    });
  }

  private async handleInsertionFailure({
    topic,
    error,
    rawPayload,
  }: {
    topic: string;
    error: string;
    rawPayload: KafkaLogPayload;
  }): Promise<void> {
    await DlqProducer.sendToDlq({
      originalTopic: topic,
      reason: KafkaMessageFailureReasonEnum.CLICKHOUSE_INSERT_FAILED,
      payload: rawPayload,
      error,
      failedAt: DateTime.now().toUTC().toISO(),
      attempts: LOG_MAX_RETRIES,
    });
  }
}

export default new UpiLoggingService();
