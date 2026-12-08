import { schema, rules } from '@ioc:Adonis/Core/Validator';

import SbmVisaUser from 'App/Models/SbmVisaUser';
import Utils from 'App/Utils/Utils';

export default class SbmVisaUserUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    mobile: schema.number.optional([
      rules.unique({
        table: SbmVisaUser.table,
        column: SbmVisaUser.columnName('mobile'),
        whereNot: { id: this.refs.id },
      }),
      rules.phone(),
    ]),
    email: schema.string.optional({ trim: true }, [rules.email()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.unique': 'Mobile number already in use',
    'email.email': 'Invalid email format',
  };
}
