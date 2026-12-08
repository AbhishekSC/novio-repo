import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { DcbCustomerSummaryTimelineEnum, DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';

export default class CustomerDcbSummaryTimelineCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    type: schema.enum(Object.values(DcbCustomerSummaryTimelineEnum)),
    event: schema.enum(Object.values(DcbSpenseEventNameEnum)),
    eventData: schema.object.nullableAndOptional().members({
      creditUtilization: schema.number.optional(),
    }),
    dcbTimelineId: schema.number(),
    createdAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'event.required': 'Event is required',
    'event.enum': 'Enter a valid Event',
    'type.required': 'Type is required',
    'type.enum': 'Enter a valid type',
    'dcbTimelineId.required': 'Dcb timeline id is required',
  };
}
