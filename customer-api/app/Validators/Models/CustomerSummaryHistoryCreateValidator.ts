import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import {
  CustomerSummaryHistorySourceEnum,
  SpenseEventNamesEnum,
  ThresholdChangeStatusEnum,
} from 'Contracts/enums/SbmSpense';

export default class CustomerSummaryHistoryCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    event: schema.enum([...Object.values(SpenseEventNamesEnum), ...Object.values(DcbSpenseEventNameEnum)]),
    key: schema.string(),
    oldValue: schema.string.optional(),
    newValue: schema.string(),
    customerSpenseTimelineId: schema.number.optional([
      rules.requiredWhen('source', '=', CustomerSummaryHistorySourceEnum.SBM),
    ]),
    dcbTimelineId: schema.number.optional([rules.requiredWhen('source', '=', CustomerSummaryHistorySourceEnum.DCB)]),
    source: schema.enum(Object.values(CustomerSummaryHistorySourceEnum)),
    thresholdChangeStatus: schema.enum.optional(Object.values(ThresholdChangeStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'event.required': 'Event is required',
    'event.enum': 'Enter a valid Event',
    'key.required': 'Key is required',
    'newValue.required': 'New Value is required',
    'customerSpenseTimelineId.requiredWhen': 'Customer spense timeline id is required',
    'dcbTimelineId.required': 'Dcb time line id is required',
    'source.required': 'Source is required',
    'source.enum': 'Enter a valid Source',
    'thresholdChangeStatus.enum': 'Enter a valid Threshold Change Status',
  };
}
