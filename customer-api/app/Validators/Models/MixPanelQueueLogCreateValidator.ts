import { schema } from '@ioc:Adonis/Core/Validator';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Utils from 'App/Utils/Utils';

export default class MixPanelQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    step: schema.enum(Object.values(MixPanelEventsEnum)),
    params: schema.object().anyMembers(),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    step: 'Please provide valid step name',
    params: 'Please provide valid params',
  };
}
