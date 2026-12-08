import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SbmEventActionMappingCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventName: schema.string({ trim: true }, [rules.maxLength(100)]),
    eventCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    eventType: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    eventStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    eventMessage: schema.string.optional({ trim: true }, [rules.maxLength(150)]),
    errorReason: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    step: schema.number.optional(),
    header: schema.object.optional().members({
      text: schema.string.optional({ trim: true }),
      color: schema.string.optional({ trim: true }),
    }),
    subHeader: schema.object.optional().members({
      text: schema.string.optional({ trim: true }),
      color: schema.string.optional({ trim: true }),
    }),
    bullets: schema.object.optional().members({
      list: schema.array.optional().members(schema.string({ trim: true })),
    }),
    timer: schema.string.optional(),
    primaryActionText: schema.string({ trim: true }, [rules.maxLength(30)]),
    secondaryAction: schema.object.optional().members({
      title: schema.string.optional({ trim: true }),
      screen: schema.string.optional({ trim: true }),
      target: schema.string.optional({ trim: true }),
      heading: schema.string.optional({ trim: true }),
    }),
    infoText: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'eventName.required': 'Event name is required',
    'eventName.maxLength': 'Event name can be max {{ options.maxLength }} characters long',
    'eventCode.maxLength': 'Event code can be max {{ options.maxLength }} characters long',
    'eventType.maxLength': 'Event type can be max {{ options.maxLength }} characters long',
    'eventStatus.maxLength': 'Event status can be max {{ options.maxLength }} characters long',
    'eventMessage.maxLength': 'Event message can be max {{ options.maxLength }} characters long',
    'errorReason.maxLength': 'Error reason can be max {{ options.maxLength }} characters long',
    'step.number': 'Step must be a number',
    'timer.number': 'Timer must be a number',
    'primaryActionText.required': 'Primary action text is required',
    'primaryActionText.maxLength': 'Primary action text can be max {{ options.maxLength }} characters long',
  };
}
