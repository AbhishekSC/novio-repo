import { rules, schema } from '@ioc:Adonis/Core/Validator';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import Utils from 'App/Utils/Utils';
import { CreditCardNetworkEnum } from 'Contracts/enums/CreditCardNetworkEnum';

export default class CustomerCreditCardUpdateRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number([rules.exists({ table: CustomerCreditCard.table, column: 'id' })]),
    creditCardVariantId: schema.string.optional({ trim: true }),
    creditCardNetworkId: schema.enum.optional(Object.values(CreditCardNetworkEnum)),
    latitude: schema.string.optional(),
    longitude: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Credit Card Id is required',
    'id.exists': 'Please select a valid Credit Card',
    'creditCardNetworkId.enum': 'Please enter a valid Network',
  };
}
