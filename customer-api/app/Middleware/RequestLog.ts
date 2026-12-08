import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Event from '@ioc:Adonis/Core/Event';
import newrelic from 'newrelic';
import Utils from 'App/Utils/Utils';

export default class RequestLog {
  public async handle(ctx: HttpContextContract, next: () => Promise<void>): Promise<void> {
    ctx.request.startTime = process.hrtime.bigint();

    if (ctx.request.method() === 'OPTIONS') {
      newrelic.getTransaction()?.ignore();
    } else {
      const url = ctx.request.url();
      newrelic.setTransactionName(url);

      const apiType = Utils.getApiType(url);
      newrelic.addCustomAttribute('dependency', apiType);
    }
    await next();

    Event.emit('log', { error: undefined, ctx });
  }
}
