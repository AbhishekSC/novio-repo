import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class CustomerEventActionMappingUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.nullableAndOptional(),
    lenderId: schema.enum.optional(Object.values(LenderEnum)),
    eventName: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    eventCode: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    eventType: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(50)]),
    eventStatus: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(50)]),
    eventMessage: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(150)]),
    errorReason: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    step: schema.number.nullableAndOptional(),
    header: schema.object.nullableAndOptional().members({
      text: schema.string.nullableAndOptional({ trim: true }),
      color: schema.string.nullableAndOptional({ trim: true }),
    }),
    subHeader: schema.object.nullableAndOptional().members({
      text: schema.string.nullableAndOptional({ trim: true }),
      color: schema.string.nullableAndOptional({ trim: true }),
    }),
    bullets: schema.object.nullableAndOptional().members({
      list: schema.array().members(schema.string({ trim: true })),
    }),
    timer: schema.string.nullableAndOptional(),
    primaryAction: schema.object.nullableAndOptional().members({
      title: schema.string({ trim: true }),
      screen: schema.string({ trim: true }),
      target: schema.string({ trim: true }),
    }),
    secondaryAction: schema.object.nullableAndOptional().members({
      title: schema.string.optional({ trim: true }),
      screen: schema.string.optional({ trim: true }),
      target: schema.string.optional({ trim: true }),
      heading: schema.string.optional({ trim: true }),
    }),
    infoText: schema.string.nullableAndOptional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.number': 'Customer ID must be a number',
    'lenderId.enum': 'Lender ID must be a valid enum value',
    'eventName.maxLength': 'Event name can be max {{ options.maxLength }} characters long',
    'eventCode.maxLength': 'Event code can be max {{ options.maxLength }} characters long',
    'eventType.maxLength': 'Event type can be max {{ options.maxLength }} characters long',
    'eventStatus.maxLength': 'Event status can be max {{ options.maxLength }} characters long',
    'eventMessage.maxLength': 'Event message can be max {{ options.maxLength }} characters long',
    'errorReason.maxLength': 'Error reason can be max {{ options.maxLength }} characters long',
    'step.number': 'Step must be a number',
    'timer.number': 'Timer must be a number',
    'primaryAction.title.required': 'Primary action title is required',
    'primaryAction.screen.required': 'Primary action screen is required',
    'primaryAction.target.required': 'Primary action target is required',
    'bullets.list.required': 'Bullets list is required',
  };
}
