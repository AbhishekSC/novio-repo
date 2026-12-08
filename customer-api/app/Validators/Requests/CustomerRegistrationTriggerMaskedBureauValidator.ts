import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerRegistrationTriggerMaskedBureauValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    selectedMaskedMobile: schema.string(),
    mobile: schema.number([rules.phone()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'selectedMaskedMobile.required': 'Please select a masked mobile',
    'mobile.required': 'Please enter masked mobile number',
  };
}
