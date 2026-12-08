import { schema, rules } from '@ioc:Adonis/Core/Validator';
import EmailLog from 'App/Models/EmailLog';
import Utils from 'App/Utils/Utils';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';

export default class EmailLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: EmailLog.table, column: 'id' })]),
    template: schema.enum(Object.values(EmailTemplateEnum), [rules.code()]),
    email: schema.string({ trim: true }, [rules.emailList()]),
    subject: schema.string.optional({ trim: true }, [rules.maxLength(200)]),
    html: schema.string.optional({ trim: true }),
    text: schema.string.optional({ trim: true }),
    params: schema.object.optional().anyMembers(),
    sent: schema.boolean.optional(),
    sentAt: schema.date.optional(),
    responseRaw: schema.string.optional({ trim: true }),
    response: schema.object.optional().anyMembers(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    template: 'Please provide valid Template name',
    email: 'Please provide valid email address',
  };
}
