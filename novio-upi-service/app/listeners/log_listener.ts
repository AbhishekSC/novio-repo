import os from 'node:os';

import { type EventsList } from '@adonisjs/core/types';
import AppLogger from '#libraries/logger/logger';

export default class LogListener {
  public async report(options: EventsList['log-object']): Promise<void> {
    const error = options?.error || {};
    const message = options?.message || 'error';
    const context = options?.context;
    const serverIp = os.hostname();
    await AppLogger.logObject({ ...error, serverIp, context }, message, 'error');
  }

  public async handle(options: EventsList['log']): Promise<void> {
    const error = options?.error || {};
    const ctx = options?.ctx;
    if (!ctx) {
      await AppLogger.logObject(
        {
          error,
          context: 'log-listener',
          message: 'Missing HttpContext in log event',
          serverIp: os.hostname(),
        },
        'log-listener',
        'warn',
      );
      return;
    }

    await AppLogger.log(error, ctx);
  }
}
