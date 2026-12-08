import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class QueryReportCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.string({ trim: true }),
    cron: schema.string({ trim: true }),
    query: schema.string({ trim: true }),
    recipients: schema.array().members(schema.string({ trim: true })),
    subject: schema.string({ trim: true }),
    text: schema.string({ trim: true }),
    isActive: schema.boolean.optional(),
    password: schema.string.optional({ trim: true }, [rules.minLength(16), rules.maxLength(32)]),
    startDate: schema.date(),
    endDate: schema.date(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.required': 'Query report id is required',
    'cron.required': 'Cron expression is required',
    'query.required': 'Query is required',
    'recipients.required': 'Recipients are required',
    'subject.required': 'Subject is required',
    'text.required': 'Text is required',
    'password.minLength': 'Password must be at least 16 characters',
    'password.maxLength': 'Password must not exceed 32 characters',
    'startDate.required': 'Start date is required',
    'endDate.required': 'End date is required',
  };
}
