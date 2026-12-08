import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SbmQueueStatusEnum, SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';

export default class CustomerSbmTransactionLedgerQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    event: schema.enum.optional(Object.values(SpenseEventNamesEnum)),
    eventDetails: schema.object.optional().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.nullableAndOptional(),
    errorDetails: schema.object.nullableAndOptional().anyMembers(),
    retryCount: schema.number.optional(),
    remark: schema.string.optional({ trim: true }),
    eventReceivedDate: schema.date.optional(),
    customerSpenseTimelineId: schema.number.optional(),
    status: schema.enum.optional(Object.values(SbmQueueStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'event.enum': 'Enter a valid Event',
    'status.enum': 'Enter a valid status',
  };
}
