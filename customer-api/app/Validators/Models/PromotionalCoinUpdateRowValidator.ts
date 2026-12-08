import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import Utils from 'App/Utils/Utils';

export default class PromotionalCoinUpdateRowValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    source: schema.string({ trim: true }, [rules.regex(Utils.ALPHANUMERIC_WITH_SPACE)]),
    customerCode: schema.string([rules.exists({ table: Customer.table, column: 'code' })]),
    mobileNumber: schema.number([rules.phone(), rules.exists({ table: Mobile.table, column: 'mobile' })]),
    rewardPoints: schema.number([rules.range(1, 1000000), rules.integer()]),
    endDate: schema.date({ format: 'dd/MM/yyyy' }, [rules.afterOrEqual('today')]),
    displayMessage: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'source.required': 'Source is required',
    'source.regex': 'Provide source in a valid format',
    'customerCode.required': 'Customer code is required',
    'customerCode.exists': 'Customer code should be valid',
    'mobileNumber.required': 'Mobile number is required',
    'mobileNumber.exists': 'Mobile number should be valid',
    'rewardPoints.required': 'Reward points are required',
    'rewardPoints.range': 'Reward points should be between {{ options.start }} to {{ options.stop }}',
    'rewardPoints.integer': 'Reward points must be a non-decimal value',
    'endDate.required': 'End date is required',
    'endDate.date': 'End date is not a valid date',
    'endDate.afterOrEqual': 'End date can not be a past date',
    'displayMessage.maxLength': 'Display message cannot exceed {{ options.maxLength }} characters',
  };
}
