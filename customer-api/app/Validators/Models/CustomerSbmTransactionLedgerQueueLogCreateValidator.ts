import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SbmQueueStatusEnum, SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';

export default class CustomerSbmTransactionLedgerQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number(),
    event: schema.enum(Object.values(SpenseEventNamesEnum)),
    eventDetails: schema.object().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.nullableAndOptional(),
    errorDetails: schema.object.nullableAndOptional().anyMembers(),
    retryCount: schema.number.optional(),
    remark: schema.string.optional({ trim: true }),
    eventReceivedDate: schema.date.optional(),
    customerSpenseTimelineId: schema.number.optional(),
    status: schema.enum(Object.values(SbmQueueStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'event.required': 'Event is required',
    'event.enum': 'Enter a valid Event',
    'eventDetails.required': 'Event Details is required',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid status',
  };
}
