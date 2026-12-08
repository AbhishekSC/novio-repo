import { schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    leadId: schema.number(),
    data: schema.object().members({
      creditCardVariant: schema.enum(Object.values(SecuredCreditCardVariantEnum)),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'leadId.required': 'Lead Id is required',
    'data.creditCardVariant.required': 'creditCardVariant is required',
  };
}
