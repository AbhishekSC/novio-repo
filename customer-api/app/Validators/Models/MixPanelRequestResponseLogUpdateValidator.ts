import { schema } from '@ioc:Adonis/Core/Validator';
import { MixPanelEventTypeEnum } from 'App/Models/MixPanelRequestResponseLog';
import Utils from 'App/Utils/Utils';

export default class MixPanelRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    step: schema.string.optional({ trim: true }),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
    type: schema.enum(Object.values(MixPanelEventTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'step.enum': 'Enter a valid step',
    'type.enum': 'Enter a valid type',
  };
}
