import { rules, schema } from '@ioc:Adonis/Core/Validator';
import NotificationTemplate from 'App/Models/NotificationTemplate';
import Utils from 'App/Utils/Utils';

export default class NotificationLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    template: schema.string.optional({ trim: true }, [
      rules.exists({ table: NotificationTemplate.table, column: 'name' }),
      rules.maxLength(100),
    ]),
    token: schema.string.optional({ trim: true }, [rules.maxLength(250)]),
    deviceId: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    title: schema.string.optional({ trim: true }),
    body: schema.string.optional({ trim: true }),
    imageUrl: schema.string.optional({ trim: true }),
    data: schema.object.optional().anyMembers(),
    params: schema.object.optional().anyMembers(),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    responseRaw: schema.string.optional({ trim: true }),
    response: schema.string.optional({ trim: true }),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'template.exists': 'Enter a valid template name',
    maxLength: '{{ field }} can be maximum of {{ options.maxLength }} characters',
  };
}
