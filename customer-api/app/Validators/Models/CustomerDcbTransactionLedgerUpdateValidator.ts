import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import {
  CustomerDcbTransactionSubTypeEnum,
  CustomerDcbTransactionTypeEnum,
  DcbSpenseEventNameEnum,
} from 'Contracts/enums/DcbSpense';

export default class CustomerDcbTransactionLedgerUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.enum.optional(Object.values(CustomerDcbTransactionTypeEnum)),
    subType: schema.enum.optional(Object.values(CustomerDcbTransactionSubTypeEnum)),
    utilizationReceived: schema.number.optional(),
    threshold: schema.number.optional(),
    creditLimit: schema.number.optional(),
    transactionValue: schema.number.optional(),
    totalUtilized: schema.number.optional(),
    totalUtilization: schema.number.optional(),
    availableLimit: schema.number.optional(),
    dcbTimelineId: schema.number.optional(),
    eventName: schema.enum.optional(Object.values(DcbSpenseEventNameEnum)),
    isManualEntry: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.enum': 'Enter a valid Type',
    'subType.enum': 'Enter a valid Sub Type',
    'eventName.enum': 'Enter a valid Event Name',
  };
}
