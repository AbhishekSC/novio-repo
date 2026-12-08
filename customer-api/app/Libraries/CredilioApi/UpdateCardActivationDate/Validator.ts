import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    leadId: schema.number(),
    cardActivationDate: schema.date(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'leadId.required': 'Lead Id is required',
    'cardActivationDate.required': 'Activation Date is required',
  };
}
