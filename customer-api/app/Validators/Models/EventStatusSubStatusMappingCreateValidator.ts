import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import { LenderEnum } from 'Contracts/enums/Lender';
import { SpenseEventNamesEnum, SpenseDropOffReasonEnum } from 'Contracts/enums/SbmSpense';

export default class EventStatusSubStatusMappingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventName: schema.enum([...Object.values(SpenseEventNamesEnum), ...Object.values(DcbSpenseEventNameEnum)]),
    eventStatus: schema.string.optional({ trim: true }),
    eventCode: schema.string.optional({ trim: true }),
    eventType: schema.string.optional({ trim: true }),
    eventMessage: schema.string.optional({ trim: true }),
    lenderId: schema.enum(Object.values(LenderEnum)),
    dropoffReason: schema.enum.optional(Object.values(SpenseDropOffReasonEnum)),
    status: schema.string({ trim: true }),
    subStatus: schema.string.optional({ trim: true }),
    displaySubStatus: schema.string.optional({ trim: true }),
    appsFlyerEventName: schema.string.optional({ trim: true }),
    cleverTapEventName: schema.string.optional({ trim: true }),
    mixPanelEventName: schema.string.optional({ trim: true }),
    firebaseEventName: schema.string.optional({ trim: true }),
    googleAdsEventName: schema.string.optional({ trim: true }),
    isPermanentRejected: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'eventName.required': 'Event name is required',
    'eventName.enum': 'Invilid event name',
    'status.required': 'Status is required',
    'lenderId.required': 'Lender is required',
    'lenderId.enum': `Invalid lender.`,
  };
}
