import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import {
  CustomerSbmTransactionSubTypeEnum,
  CustomerSbmTransactionTypeEnum,
  SpenseEventNamesEnum,
} from 'Contracts/enums/SbmSpense';

export default class CustomerSbmTransactionLedgerUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.enum.optional(Object.values(CustomerSbmTransactionTypeEnum)),
    subType: schema.enum.optional(Object.values(CustomerSbmTransactionSubTypeEnum)),
    utilizationReceived: schema.number.optional(),
    threshold: schema.number.optional(),
    creditLimit: schema.number.optional(),
    transactionValue: schema.number.optional(),
    totalUtilized: schema.number.optional(),
    totalUtilization: schema.number.optional(),
    availableLimit: schema.number.optional(),
    customerSpenseTimelineId: schema.number.optional(),
    eventName: schema.enum.optional(Object.values(SpenseEventNamesEnum)),
    isManualEntry: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.enum': 'Enter a valid Type',
    'subType.enum': 'Enter a valid Sub Type',
    'eventName.enum': 'Enter a valid Event Name',
  };
}
