import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export default class BannerRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    screen: schema.enum(Object.values(CustomerScreenEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screen.required': 'Screen is required',
    'screen.enum': 'Please enter valid screen value',
  };
}
