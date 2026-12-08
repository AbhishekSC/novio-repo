import { type MonitoringCode } from '#contracts/enums/logger';
import { HttpContext } from '@adonisjs/core/http';
import emitter from '@adonisjs/core/services/emitter';

export type MetricType = {
  code: MonitoringCode;
  status: 'error' | 'success' | 'warn' | 'info';
  responseTime?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error?: Record<string, any> | string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response?: any;
  service?: string;
  eventId?: string;
  topic?: string;
  attempts?: number;
  modelName?: string;
  message?: string;
};

export default class MonitoringService {
  public static async logMetric(metric: MetricType): Promise<void> {
    const ctx = HttpContext.get();
    const ip = ctx?.request.ip();
    const statusCode = ctx?.response.getStatus();
    const logObject = {
      code: metric.code,
      ip,
      statusCode,
      status: metric.status,
      context: 'app-monitoring',
      error: metric.error,
      responseTime: metric.responseTime,
      payload: metric.payload,
      response: metric.response,
      service: metric.service,
      eventId: metric.eventId,
      topic: metric.topic,
      attempts: metric.attempts,
      modelName: metric.modelName,
      message: metric.message,
    };
    emitter.emit('log-metric', logObject);
  }
}
