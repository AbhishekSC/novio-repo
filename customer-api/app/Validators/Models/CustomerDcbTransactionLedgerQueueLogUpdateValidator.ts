import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { DcbSpenseEventNameEnum, DcbQueueStatusEnum } from 'Contracts/enums/DcbSpense';

export default class CustomerDcbTransactionLedgerQueueLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    event: schema.enum.optional(Object.values(DcbSpenseEventNameEnum)),
    eventDetails: schema.object.optional().anyMembers(),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.nullableAndOptional(),
    errorDetails: schema.object.nullableAndOptional().anyMembers(),
    retryCount: schema.number.optional(),
    remark: schema.string.optional({ trim: true }),
    eventReceivedDate: schema.date.optional(),
    dcbTimelineId: schema.number.optional(),
    status: schema.enum.optional(Object.values(DcbQueueStatusEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'event.enum': 'Enter a valid Event',
    'status.enum': 'Enter a valid status',
  };
}
