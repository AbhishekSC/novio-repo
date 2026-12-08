import os from 'node:os';

import { type EventsList } from '@adonisjs/core/types';
import AppLogger from '#libraries/logger/app_logger/index';

export default class LogListener {
  public async handle(options: EventsList['log-object']): Promise<void> {
    const error = options?.error || null;
    const message = options?.message || 'error';
    const context = options?.context;
    const serverIp = os.hostname();
    const level = options.level ?? 'error';
    await AppLogger.logObject({ ...error, serverIp, context }, message, level);
  }

  public async metric(options: EventsList['log-metric']): Promise<void> {
    const message = (options.status || 'info') as string;
    const serverIp = os.hostname();
    await AppLogger.logObject({ ...options, serverIp }, message, 'info');
  }
}
