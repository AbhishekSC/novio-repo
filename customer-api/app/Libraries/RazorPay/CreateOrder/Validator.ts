import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    amount: schema.number([rules.unsigned(), rules.range(1, 999999999)]),
    currency: schema.string.optional({}, [rules.maxLength(3)]),
    receipt: schema.string({}, [rules.maxLength(40)]),
    notes: schema.object.optional().anyMembers(),
    bankAccount: schema.object.optional().members({
      accountNumber: schema.string({}, [rules.maxLength(40)]),
      ifscCode: schema.string({}, [rules.maxLength(11), rules.minLength(11)]),
      name: schema.string({}, [rules.maxLength(120)]),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'amount.required': 'Amount is required',
    'amount.unsigned': 'Amount must be a positive number',
    'amount.range': 'Amount must be between 1 and 999999999 paise',
    'currency.maxLength': 'Currency code must not exceed 3 characters',
    'receipt.required': 'Receipt is required',
    'receipt.maxLength': 'Receipt must not exceed 40 characters',
    'bankAccount.required': 'Bank account details are required',
    'bankAccount.accountNumber.required': 'Account number is required',
    'bankAccount.accountNumber.maxLength': 'Account number must not exceed 40 characters',
    'bankAccount.ifscCode.required': 'IFSC code is required',
    'bankAccount.ifscCode.maxLength': 'IFSC code must be 11 characters',
    'bankAccount.ifscCode.minLength': 'IFSC code must be 11 characters',
    'bankAccount.name.required': 'Account holder name is required',
    'bankAccount.name.maxLength': 'Account holder name must not exceed 120 characters',
  };
}
