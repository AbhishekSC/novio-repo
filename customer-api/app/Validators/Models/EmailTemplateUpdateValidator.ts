import { schema, rules } from '@ioc:Adonis/Core/Validator';
import EmailTemplate from 'App/Models/EmailTemplate';
import Utils from 'App/Utils/Utils';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';

export default class EmailTemplateUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs(this.data);

  public schema = schema.create({
    name: schema.enum.optional(Object.values(EmailTemplateEnum), [
      rules.code(),
      rules.unique({ table: EmailTemplate.table, column: 'name', whereNot: { id: this.refs.id } }),
    ]),
    isActive: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    name: 'Please provide valid Template name',
    'name.unique': 'Template with given name already exists.',
  };
}
