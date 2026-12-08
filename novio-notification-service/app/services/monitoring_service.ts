import { type MonitoringCode } from '#contracts/enums/monitoring_code';
import { HttpContext } from '@adonisjs/core/http';
import emitter from '@adonisjs/core/services/emitter';

export type MetricType = {
  code: MonitoringCode;
  status: 'error' | 'success';
  responseTime?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response?: any;
  novioCode: string;
  idempotencyKey?: string;
};

export default class MonitoringService {
  public static async logMetric(metric: MetricType): Promise<void> {
    const ctx = HttpContext.get();
    const ip = ctx?.request.ip();
    const statusCode = ctx?.response.getStatus();
    const code = metric.code;
    const error = metric?.error;
    const payload = metric?.payload;
    const response = metric?.response;
    const logObject = {
      code,
      ip,
      statusCode,
      status: metric?.status,
      context: 'app-monitoring',
      error,
      responseTime: metric?.responseTime,
      payload,
      response,
      idempotencyKey: metric?.idempotencyKey,
      novioCode: metric?.novioCode,
    };
    emitter.emit('log-metric', logObject);
  }
}
