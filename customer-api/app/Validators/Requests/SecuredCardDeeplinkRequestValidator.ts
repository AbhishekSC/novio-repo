import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SecuredCardVariationEnum } from 'Contracts/enums/Customer';

export default class SecuredCardDeeplinkRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    variation: schema.enum(Object.values(SecuredCardVariationEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'variation.required': 'Variation is required',
    'variation.enum': 'Enter a valid variation',
  };
}
