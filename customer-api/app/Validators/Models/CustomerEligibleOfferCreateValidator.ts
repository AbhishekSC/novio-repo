import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';

import SpecialOffer from 'App/Models/SpecialOffer';
import Utils from 'App/Utils/Utils';

export default class CustomerEligibleOfferCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    specialOfferId: schema.string({ trim: true }, [rules.exists({ table: SpecialOffer.table, column: 'id' })]),
    isAvailed: schema.boolean(),
    offerStatus: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Customer Id should be valid',
    'specialOfferId.required': 'Offer Id is required',
    'specialOfferId.exists': 'Offer Id should be valid',
    'isAvailed.required': 'Is Availed is required',
  };
}
