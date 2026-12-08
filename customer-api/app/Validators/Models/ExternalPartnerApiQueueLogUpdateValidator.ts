import { schema } from '@ioc:Adonis/Core/Validator';
import { MtuzoStepEnum } from 'App/Libraries/Mtuzo/contract/enums';
import { ThriweStepEnum } from 'App/Libraries/Thriwe/contract/enum';
import Utils from 'App/Utils/Utils';

export default class ExternalPartnerApiQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    step: schema.enum.optional(Object.values(Object.assign({}, ThriweStepEnum, MtuzoStepEnum))),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    retryCount: schema.number.optional(),
    partnerName: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));
}
