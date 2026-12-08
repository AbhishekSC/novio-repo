import { schema, rules } from '@ioc:Adonis/Core/Validator';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import Utils from 'App/Utils/Utils';

export default class CustomerTimelineCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerRegistrationId: schema.number.optional(),
    customerId: schema.number.optional(),
    status: schema.string({ trim: true }, [rules.maxLength(50)]),
    meta: schema.object.optional().anyMembers(),
    customerCreditCardId: schema.number.optional([rules.exists({ table: CustomerCreditCard.table, column: 'id' })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'status.required': 'Status is required',
    'status.maxLength': 'Status can be max {{ options.maxLength }} characters long',
    'customerCreditCardId.exists': 'Enter a valid Customer Credit Card Id',
  };
}
