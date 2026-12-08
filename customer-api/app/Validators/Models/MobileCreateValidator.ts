import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';

export default class MobileCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.unique({ table: Mobile.table, column: 'mobile' }), rules.phone()]),
    meta: schema.object.optional().anyMembers(),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile number is required',
    'mobile.unique': 'Mobile number already in use',
  };
}
