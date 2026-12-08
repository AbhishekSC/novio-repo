import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class CustomerPanRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    pan: schema.string({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string({ trim: true }, [rules.maxLength(90)]),
    lastName: schema.string({ trim: true }, [
      rules.maxLength(25),
      rules.alpha(),
      rules.stringNotEqualToField({
        fieldToCompare: 'firstName',
        checkLength: false,
      }),
      rules.minLength(1),
    ]),
    firstName: schema.string({ trim: true }, [
      rules.maxLength(25),
      rules.alpha(),
      rules.stringNotEqualToField({
        fieldToCompare: 'lastName',
        checkLength: false,
      }),
      rules.minLength(1),
    ]),
    middleName: schema.string.optional({ trim: true }, [
      rules.maxLength(40),
      rules.alpha({ allow: ['space'] }),
      rules.stringNotEqualToField({
        fieldToCompare: 'firstName',
        checkLength: false,
      }),
      rules.stringNotEqualToField({
        fieldToCompare: 'lastName',
        checkLength: false,
      }),
    ]),
    isTermsAccepted: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'pan.required': 'Pan is required',
    'pan.pan': 'Please enter a valid PAN',
    'fullName.required': 'Name is required',
    'fullName.maxLength': ' Full name can be max {{ options.maxLength }} characters long',
    'firstName.required': 'First name is required',
    'firstName.maxLength': ' First name can be max {{ options.maxLength }} characters long',
    'middleName.maxLength': ' Middle name can be max {{ options.maxLength }} characters long',
    'lastName.required': 'Last name is required',
    'lastName.maxLength': ' Last name can be max {{ options.maxLength }} characters long',
    'isTermsAccepted.required': 'Please select terms and conditions',
    'isTermsAccepted.boolean': 'Please select terms and conditions',
  };
}
