import { EventsList } from '@ioc:Adonis/Core/Event';

import os from 'os';

import NovioLogger from 'App/Libraries/NovioLogger';

export default class LogListener {
  public async handle(options: EventsList['log']): Promise<void> {
    const error = options?.error || null;
    const ctx = options?.ctx;
    await NovioLogger.log(error, ctx);
  }

  public async report(options: EventsList['log-object']): Promise<void> {
    const error = options?.error || null;
    const message = options?.message || 'error';
    const context = options?.context;
    const serverIp = os.hostname();
    await NovioLogger.logObject({ ...error, serverIp, context }, message);
  }

  public async metric(options: EventsList['log-metric']): Promise<void> {
    const message = (options.status || 'info') as string;
    const serverIp = os.hostname();
    await NovioLogger.logObject({ ...options, serverIp }, message);
  }
}
