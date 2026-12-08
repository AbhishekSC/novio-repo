import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobBankAccountVerificationRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    accountHolderName: schema.string({ trim: true }, [
      rules.alpha({ allow: ['space'] }),
      rules.minLength(2),
      rules.maxLength(100),
      rules.fullName(),
    ]),
    accountNumber: schema.string({ trim: true }, [rules.minLength(9), rules.maxLength(18)]),
    ifscCode: schema.string({ trim: true }, [rules.regex(Utils.IFSC_CODE)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'accountHolderName.required': 'Account holder name is required',
    'accountHolderName.minLength': 'Account holder name must be at least 2 characters',
    'accountHolderName.maxLength': 'Account holder name must not exceed 100 characters',
    'accountHolderName.alpha': 'Account holder name must only contain letters and spaces',
    'accountHolderName.fullName': 'Please provide full name',
    'accountNumber.required': 'Account number is required',
    'accountNumber.minLength': 'Account number must be at least 9 digits',
    'accountNumber.maxLength': 'Account number must not exceed 18 digits',
    'ifscCode.required': 'IFSC code is required',
    'ifscCode.regex': 'Please provide a valid IFSC code (e.g., SBIN0001234)',
  };
}
