import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class QueryReportUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string.optional({ trim: true }),
    cron: schema.string.optional({ trim: true }),
    query: schema.string.optional({ trim: true }),
    recipients: schema.array.optional().members(schema.string({ trim: true })),
    subject: schema.string.optional({ trim: true }),
    text: schema.string.optional({ trim: true }),
    isActive: schema.boolean.optional(),
    password: schema.string.optional({ trim: true }, [rules.minLength(16), rules.maxLength(32)]),
    startDate: schema.date.optional(),
    endDate: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'password.minLength': 'Password must be at least 16 characters',
    'password.maxLength': 'Password must not exceed 32 characters',
  };
}
