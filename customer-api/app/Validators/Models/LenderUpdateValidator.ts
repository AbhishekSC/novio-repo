import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class LenderUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    name: schema.string.optional({ trim: true }, [rules.maxLength(100), rules.alpha({ allow: ['space'] })]),
    shortName: schema.string.optional({ trim: true }, [rules.maxLength(50), rules.alpha({ allow: ['space'] })]),
    isActive: schema.boolean.optional(),
    icon: schema.string.nullableAndOptional({ trim: true }, [rules.url(), rules.maxLength(200)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'name.maxLength': 'Name cannot be longer than {{ options.maxLength }} characters',
    'shortName.maxLength': 'Short Name cannot be longer than {{ options.maxLength }} characters',
    'icon.url': 'Enter a valid Icon Url',
    'icon.maxLength': 'Icon Url can be max {{ options.maxLength }} characters long',
  };
}
