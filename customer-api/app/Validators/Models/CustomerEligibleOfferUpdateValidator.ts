import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Customer from 'App/Models/Customer';
import SpecialOffer from 'App/Models/SpecialOffer';
import Utils from 'App/Utils/Utils';

export default class CustomerEligibleOfferUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    specialOfferId: schema.string.optional({ trim: true }, [rules.exists({ table: SpecialOffer.table, column: 'id' })]),
    isAvailed: schema.boolean.optional(),
    offerStatus: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
