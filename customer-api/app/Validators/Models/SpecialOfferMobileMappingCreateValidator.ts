import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SpecialOfferMobileMappingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    specialOfferId: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile is required',
    'mobile.phone': 'Enter valid mobile',
    'specialOfferId.rqeuired': 'Offer Id is required',
  };
}
