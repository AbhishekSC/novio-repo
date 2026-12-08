import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import BureauRequestResponseLog from 'App/Models/BureauRequestResponseLog';
import { BureauStepEnum } from 'Contracts/enums/Bureau';

export default class BureauRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: BureauRequestResponseLog.table, column: 'id' })]),
    customerRegistrationId: schema.number.optional([rules.requiredIfNotExists('customerId')]),
    customerId: schema.number.optional(),
    step: schema.enum(Object.values(BureauStepEnum)),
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
    'customerRegistrationId.requiredIfNotExists': 'Customer registration id is required',
    'step.required': 'Bureau step is required',
    'step.enum': 'Enter a valid bureau step',
    'archived.required': 'Archived is required',
  };
}
