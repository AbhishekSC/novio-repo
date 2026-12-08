import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import {
  CustomerSbmTransactionTypeEnum,
  CustomerSbmTransactionSubTypeEnum,
  SpenseEventNamesEnum,
} from 'Contracts/enums/SbmSpense';

export default class CustomerSbmTransactionLedgerCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    type: schema.enum(Object.values(CustomerSbmTransactionTypeEnum)),
    subType: schema.enum(Object.values(CustomerSbmTransactionSubTypeEnum)),
    utilizationReceived: schema.number.optional(),
    threshold: schema.number.optional(),
    creditLimit: schema.number.optional(),
    transactionValue: schema.number.optional(),
    totalUtilized: schema.number.optional(),
    totalUtilization: schema.number.optional(),
    availableLimit: schema.number.optional(),
    customerSpenseTimelineId: schema.number.optional(),
    eventName: schema.enum(Object.values(SpenseEventNamesEnum)),
    createdAt: schema.date.optional(),
    isManualEntry: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'type.required': 'Type is required',
    'type.enum': 'Enter a valid Type',
    'subType.required': 'Sub Type is required',
    'subType.enum': 'Enter a valid Sub Type',
    'eventName.required': 'Event Name is required',
    'eventName.enum': 'Enter a valid Event Name',
  };
}
