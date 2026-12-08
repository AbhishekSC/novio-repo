import { schema, rules } from '@ioc:Adonis/Core/Validator';

import SbmVisaUser from 'App/Models/SbmVisaUser';
import Utils from 'App/Utils/Utils';

export default class SbmVisaUserCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([
      rules.unique({ table: SbmVisaUser.table, column: SbmVisaUser.columnName('mobile') }),
      rules.phone(),
    ]),
    email: schema.string({ trim: true }, [rules.email()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile number is required',
    'mobile.unique': 'Mobile number already in use',
    'email.required': 'Email is required',
    'email.email': 'Invalid email format',
  };
}
