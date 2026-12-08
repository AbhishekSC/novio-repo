import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';

export default class PromotionalCoinCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    source: schema.string({ trim: true }, [rules.regex(Utils.ALPHANUMERIC_WITH_SPACE)]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    mobileNumber: schema.number([
      rules.phone(),
      rules.exists({ table: Mobile.table, column: 'mobile', where: { customer_id: this.refs.customerId } }),
    ]),
    rewardPoints: schema.number([rules.range(1, 1000000), rules.integer()]),
    endDate: schema.date({}, [rules.afterOrEqual('today')]),
    displayMessage: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    isNotified: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'source.required': 'Source is required',
    'source.regex': 'Provide source in a valid format',
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Customer Id should be valid',
    'mobileNumber.required': 'Mobile number is required',
    'mobileNumber.exists': 'Mobile number and customer id mismatch',
    'rewardPoints.required': 'Reward points are required',
    'rewardPoints.range': 'Reward points should be between {{ options.start }} to {{ options.stop }}',
    'rewardPoints.integer': 'Reward points must be a non-decimal value',
    'endDate.required': 'End date is required',
    'endDate.date': 'End date is invalid',
    'endDate.afterOrEqual': 'End date can not be a past date',
    'displayMessage.maxLength': 'Display message cannot exceed {{ options.maxLength }} characters',
  };
}
