import { rules, schema } from '@ioc:Adonis/Core/Validator';
import NotificationTemplate from 'App/Models/NotificationTemplate';
import Utils from 'App/Utils/Utils';

export default class NotificationTemplateCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    name: schema.string({ trim: true }, [
      rules.maxLength(100),
      rules.unique({ table: NotificationTemplate.table, column: 'name' }),
    ]),
    title: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    body: schema.string.optional({ trim: true }, [rules.maxLength(500)]),
    imageUrl: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
    isActive: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'name.required': 'Name is required',
    'name.unique': 'Name is already in use',
    maxLength: '{{ field }} can be maximum of {{ options.maxLength }} characters',
  };
}
