import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerRegistrationVerifyMaskedBureauOtpValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    selectedMaskedMobile: schema.string.optional({ trim: true }),
    mobile: schema.number.optional([rules.phone()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'selectedMaskedMobile.required': 'Please select a masked mobile',
    'mobile.required': 'Please enter the complete mobile of the selected masked mobile',
  };
}
