import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LeadReportDateFilterTypeEnum } from 'Contracts/enums/AdminReport';
import { LenderEnum } from '../../../contracts/enums/Lender';

export default class AdminLeadReportRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    from: schema.string(),
    to: schema.string(),
    customerCode: schema.string.optional(),
    customerMobileNumber: schema.number.optional(),
    lender: schema.enum.optional(Object.values(LenderEnum)),
    dateFilterType: schema.enum.optional(Object.values(LeadReportDateFilterTypeEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'from.required': 'The from date is required',
    'to.required': 'The to date is required',
    'customerCode.string': 'The customer code must be a string',
    'customerMobileNumber.number': 'The customer mobile number must be a number',
    'lender.enum': 'Enter a valid lender',
    'dateFilterType.enum': 'Enter a valid date filter type',
  };
}
