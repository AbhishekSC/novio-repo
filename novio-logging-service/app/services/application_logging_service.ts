import { DateTime } from 'luxon';
import { KafkaTopicEnum } from '#contracts/constants/kafka';
import { ServiceEnum } from '#contracts/enums/service';
import { KafkaMessageFailureReasonEnum } from '#contracts/enums/kafka';
import { MonitoringCode } from '#contracts/enums/logger';
import { LOG_MAX_RETRIES } from '#contracts/constants/constants';
import ApplicationLog from '#models/clickhouse/application_log';
import { ClickhouseService } from '#services/clickhouse_service';
import MonitoringService from '#services/monitoring_service';
import { applicationLogConsumerValidator } from '#validators/services/application_log_validator';
import { type KafkaApplicationLogPayload } from '#types/core';
import DlqProducer from '#producers/dlq_producer';

class ApplicationLoggingService {
  public async insertLog(
    rawPayload: KafkaApplicationLogPayload,
    topic: string = KafkaTopicEnum.NovioLogging,
  ): Promise<boolean> {
    // 1. Validation
    let data: KafkaApplicationLogPayload;
    try {
      const validatedData = await applicationLogConsumerValidator.validate(rawPayload);
      data = validatedData as KafkaApplicationLogPayload;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.handleValidationFailure({ topic, error: message, rawPayload });
      return false;
    }

    // 2. Transformation
    const row = ApplicationLog.toApplicationLogClickhouseRow(data);

    // 3. Insertion
    const inserted = await ClickhouseService.insertWithRetry(ApplicationLog, row, topic);

    if (!inserted) {
      await this.handleInsertionFailure({
        topic,
        error: `Failed to insert into ${ApplicationLog.name} after ${LOG_MAX_RETRIES} retries`,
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
    rawPayload: KafkaApplicationLogPayload;
  }): Promise<void> {
    await MonitoringService.logMetric({
      code: MonitoringCode.LOG_VALIDATION_FAILURE,
      status: 'error',
      service: ServiceEnum.ApplicationService,
      eventId: rawPayload.eventId,
      topic,
      error: { message: error },
      payload: rawPayload as unknown as Record<string, unknown>,
    });
  }

  private async handleInsertionFailure({
    topic,
    error,
    rawPayload,
  }: {
    topic: string;
    error: string;
    rawPayload: KafkaApplicationLogPayload;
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

export default new ApplicationLoggingService();
