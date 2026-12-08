import { HttpContext } from '@adonisjs/core/http';
import emitter from '@adonisjs/core/services/emitter';
import { type MonitoringCode } from '#contracts/enums/monitoring_code';

// Ported from customer-api's app/Services/MonitoringService.ts (same shape
// also ported into novio-upi-service's app/services/monitoring_service.ts) —
// restores the structured operational metrics OnArrival/booking code emitted
// before migration, which had been silently replaced with bare console.error
// calls. Routes through the same 'log-metric' event + AppLogger sink
// reward-service already has for 'log-object' (see app/libraries/logger/logger.ts),
// which pushes to New Relic's Log Management API today — flagged to the user
// as not matching their stated move to SigNoz; ported as-is per their
// explicit instruction to match the existing novio-api/upi-service pattern.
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
};

export default class MonitoringService {
  public static logMetric(metric: MetricType): void {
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
    };
    emitter.emit('log-metric', logObject);
  }
}
