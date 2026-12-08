import { MonitoringCode } from '#contracts/enums/logger';
import { LOG_MAX_RETRIES, LOG_RETRY_DELAY_MS } from '#contracts/constants/constants';
import { type ApplicationLogRow, type ServiceLogRow } from '#types/core';
import { type BaseClickhouseModel } from '#models/clickhouse/base_clickhouse_model';
import MonitoringService from '#services/monitoring_service';
import CommonHelper from '#helpers/common';

export class ClickhouseService {
  /**
   * Inserts a transformed row into ClickHouse with retries.
   * Returns `true` if insert succeeds, or `false` if all retries fail.
   */
  static async insertWithRetry<T extends ServiceLogRow | ApplicationLogRow>(
    model: typeof BaseClickhouseModel,
    row: T,
    topic: string,
  ): Promise<boolean> {
    const modelName = model.name;
    let lastError: unknown;

    for (let attempt = 1; attempt <= LOG_MAX_RETRIES; attempt++) {
      try {
        await model.insert([row]);

        await MonitoringService.logMetric({
          code: MonitoringCode.CLICKHOUSE_INSERT_SUCCESS,
          status: 'success',
          modelName,
          topic,
          message: `Inserted row into ${modelName}`,
          payload: { eventId: row.event_id },
        });

        return true;
      } catch (err) {
        lastError = err;

        await MonitoringService.logMetric({
          code: MonitoringCode.CLICKHOUSE_INSERT_RETRY,
          status: 'warn',
          modelName,
          topic,
          attempts: attempt,
          message: `Insert attempt ${attempt}/${LOG_MAX_RETRIES} failed for ${modelName}`,
          error: err instanceof Error ? { message: err.message, stack: err.stack } : { message: String(err) },
        });

        if (attempt < LOG_MAX_RETRIES) {
          await CommonHelper.delay(LOG_RETRY_DELAY_MS);
        }
      }
    }

    const errorMessage = lastError instanceof Error ? lastError.message : String(lastError);

    await MonitoringService.logMetric({
      code: MonitoringCode.CLICKHOUSE_INSERT_FAILURE,
      status: 'error',
      modelName,
      topic,
      attempts: LOG_MAX_RETRIES,
      message: `All ${LOG_MAX_RETRIES} insert attempts failed for ${modelName}`,
      error: { message: errorMessage },
    });

    return false;
  }
}
