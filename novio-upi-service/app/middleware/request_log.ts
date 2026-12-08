import { type NextFn } from '@adonisjs/core/types/http';
import type { HttpContext } from '@adonisjs/core/http';
import emitter from '@adonisjs/core/services/emitter';
import newrelic from 'newrelic';

export default class RequestLog {
  handle(ctx: HttpContext, next: NextFn): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (ctx.request as any).startTime = process.hrtime.bigint();
    if (ctx.request.method() === 'OPTIONS') {
      newrelic.getTransaction()?.ignore();
    } else {
      const url = ctx.request.url();
      newrelic.setTransactionName(url);
      newrelic.addCustomAttribute('dependency', url);
    }

    emitter.emit('log', { error: {}, ctx });

    return next();
  }
}
