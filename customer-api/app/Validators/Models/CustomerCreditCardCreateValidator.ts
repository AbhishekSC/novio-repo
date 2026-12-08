import { schema, rules } from '@ioc:Adonis/Core/Validator';
import CreditCardNetwork from 'App/Models/CreditCardNetwork';

import CreditCardVariant from 'App/Models/CreditCardVariant';
import Customer from 'App/Models/Customer';
import Lender from 'App/Models/Lender';
import Utils from 'App/Utils/Utils';
import { CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';

export default class CustomerCreditCardCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    lenderId: schema.string({ trim: true }, [
      rules.maxLength(50),
      rules.code(),
      rules.exists({ table: Lender.table, column: 'id' }),
    ]),
    creditCardVariantId: schema.string.optional({ trim: true }, [
      rules.maxLength(50),
      rules.code(),
      rules.exists({ table: CreditCardVariant.table, column: 'id' }),
    ]),
    creditCardNetworkId: schema.string.optional({ trim: true }, [
      rules.maxLength(50),
      rules.code(),
      rules.exists({ table: CreditCardNetwork.table, column: 'id' }),
    ]),
    isVerified: schema.boolean(),
    isDeleted: schema.boolean(),
    meta: schema.object.optional().members({
      source: schema.enum.optional(Object.values(CustomerCreditCardSourceEnum)),
      dateOpened: schema.string.optional({ trim: true }),
      accountNumber: schema.string.optional({ trim: true }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Customer Id should be valid',
    'lenderId.required': 'Lender Id is required',
    'lenderId.exists': 'Lender Id should be valid',
    'lenderId.maxLength': 'Lender Id cannot be longer than {{ options.maxLength }} characters',
    'creditCardVariantId.maxLength': 'Credit Card Variant Id cannot be longer than {{ options.maxLength }} characters',
    'creditCardVariantId.exists': 'Credit Card Variant Id should be valid',
    'creditCardNetworkId.maxLength': 'Credit Card Network Id cannot be longer than {{ options.maxLength }} characters',
    'creditCardNetworkId.exists': 'Credit Card Network Id should be valid',
    'isVerified.required': 'Is Verified is required',
    'isDeleted.required': 'Is Deleted is required',
  };
}
