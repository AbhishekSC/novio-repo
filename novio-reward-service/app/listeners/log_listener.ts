import os from 'node:os';

import { type EventsList } from '@adonisjs/core/types';
import AppLogger from '../libraries/logger/logger.ts';

export default class LogListener {
  public async report(options: EventsList['log-object']): Promise<void> {
    const error = options?.error || null;
    const message = options?.message || 'error';
    const context = options?.context;
    const serverIp = os.hostname();
    await AppLogger.logObject({ ...error, serverIp, context }, message, 'error');
  }

  // Ported from customer-api's LogListener.metric() — the 'log-metric'
  // consumer side, restoring MonitoringService.logMetric()'s actual sink
  // (upi-service declares the same event type but never wires a handler to
  // it, so its logMetric() calls currently go nowhere; this wires it fully).
  public async metric(options: EventsList['log-metric']): Promise<void> {
    const message = (options.status as string) || 'info';
    const serverIp = os.hostname();
    await AppLogger.logObject({ ...options, serverIp }, message, 'info');
  }
}
