import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DcbEventActionMappingUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    eventCode: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    eventType: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    eventStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    eventMessage: schema.string.optional({ trim: true }, [rules.maxLength(150)]),
    errorReason: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    step: schema.number.optional(),
    header: schema.object.optional().members({
      text: schema.string({ trim: true }),
      color: schema.string({ trim: true }),
    }),
    subHeader: schema.object.optional().members({
      text: schema.string({ trim: true }),
      color: schema.string({ trim: true }),
    }),
    bullets: schema.object.optional().members({
      list: schema.array().members(schema.string({ trim: true })),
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
    'eventName.maxLength': 'Event name can be max {{ options.maxLength }} characters long',
    'eventCode.maxLength': 'Event code can be max {{ options.maxLength }} characters long',
    'eventType.maxLength': 'Event type can be max {{ options.maxLength }} characters long',
    'eventStatus.maxLength': 'Event status can be max {{ options.maxLength }} characters long',
    'eventMessage.maxLength': 'Event message can be max {{ options.maxLength }} characters long',
    'errorReason.maxLength': 'Error reason can be max {{ options.maxLength }} characters long',
    'step.number': 'Step must be a number',
    'header.text.required': 'Header text is required',
    'header.color.required': 'Header color is required',
    'subHeader.text.required': 'Sub header text is required',
    'subHeader.color.required': 'Sub header color is required',
    'bullets.list.required': 'Bullets list is required',
    'timer.number': 'Timer must be a number',
    'primaryActionText.required': 'Primary action text is required',
    'primaryActionText.maxLength': 'Primary action text can be max {{ options.maxLength }} characters long',
  };
}
