import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { BureauStepEnum } from 'Contracts/enums/Bureau';

export default class BureauRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    step: schema.enum.optional(Object.values(BureauStepEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    responseRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    errorDetails: schema.object.optional().anyMembers(),
    consent: schema.boolean.optional(),
    consentDate: schema.date.optional(),
    archived: schema.boolean.optional(),
    isCrif: schema.boolean.optional(),
    meta: schema.object.optional().members({
      responseTimeInMs: schema.number.optional(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'step.enum': 'Enter a valid bureau step',
  };
}
