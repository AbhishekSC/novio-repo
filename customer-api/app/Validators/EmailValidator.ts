import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class EmailValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    email: schema.string({ trim: true }, [
      rules.email(),
      rules.normalizeEmail({ gmailRemoveDots: false }),
      rules.minLength(7),
      rules.maxLength(40),
      rules.unique({ table: Customer.table, column: 'email' }),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'email.required': 'Email is required',
    'email.unique': 'Email is already in use',
    'email.email': 'Enter a valid Email Id',
    'email.maxLength': 'Email Id should be max {{ options.maxLength }} characters',
    'email.minLength': 'Email Id should be at least {{ options.minLength }} characters',
  };
}
