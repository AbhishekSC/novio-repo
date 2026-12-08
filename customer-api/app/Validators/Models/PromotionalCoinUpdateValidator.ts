import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';

export default class PromotionalCoinUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    source: schema.string.optional({ trim: true }, [rules.regex(Utils.ALPHANUMERIC_WITH_SPACE)]),
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    mobileNumber: schema.number.optional([
      rules.phone(),
      rules.exists({ table: Mobile.table, column: 'mobile', where: { customer_id: this.refs.customerId } }),
    ]),
    rewardPoints: schema.number.optional([rules.range(1, 1000000), rules.integer()]),
    endDate: schema.date.optional({}, [rules.afterOrEqual('today')]),
    displayMessage: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    isNotified: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'source.regex': 'Provide source in a valid format',
    'customerId.exists': 'Customer Id should be valid',
    'mobileNumber.exists': 'Mobile number and customer id mismatch',
    'rewardPoints.range': 'Reward points should be between {{ options.start }} to {{ options.stop }}',
    'rewardPoints.integer': 'Reward points must be a non-decimal value',
    'endDate.date': 'End date is invalid',
    'endDate.afterOrEqual': 'End date can not be a past date',
    'displayMessage.maxLength': 'Display message cannot exceed {{ options.maxLength }} characters',
  };
}
