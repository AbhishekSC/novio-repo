import { schema, CustomMessages, rules } from '@ioc:Adonis/Core/Validator';

/**
 * Validator for Session Creation (mPin Token) API
 */
export default class Validator {
  public data: Record<string, unknown>;

  constructor(data: Record<string, unknown>) {
    this.data = data;
  }

  public schema = schema.create({
    requestToken: schema.string({ trim: true }, [rules.minLength(1)]),
    userId: schema.string({ trim: true }, [rules.minLength(1)]),
    mobileNo: schema.string({ trim: true }, [rules.minLength(10), rules.maxLength(10), rules.regex(/^[0-9]{10}$/)]),
    dob: schema.string({ trim: true }, [
      rules.regex(/^\d{2}\/\d{2}\/\d{4}$/), // DD/MM/YYYY format
    ]),
    pan: schema.string({ trim: true }, [
      rules.minLength(10),
      rules.maxLength(10),
      rules.regex(/^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/),
    ]),
    clientDeviceId: schema.string({ trim: true }, [rules.minLength(1)]),
  });

  public messages: CustomMessages = {
    'requestToken.required': 'Request token is required',
    'userId.required': 'User ID is required',
    'mobileNo.required': 'Mobile number is required',
    'mobileNo.minLength': 'Mobile number must be 10 digits',
    'mobileNo.maxLength': 'Mobile number must be 10 digits',
    'mobileNo.regex': 'Mobile number must contain only digits',
    'dob.required': 'Date of birth is required',
    'dob.regex': 'Date of birth must be in DD/MM/YYYY format',
    'pan.required': 'PAN is required',
    'pan.minLength': 'PAN must be 10 characters',
    'pan.maxLength': 'PAN must be 10 characters',
    'pan.regex': 'Invalid PAN format',
    'clientDeviceId.required': 'Client device ID is required',
  };
}
