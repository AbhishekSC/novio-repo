import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';

export default class DocumentCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: Document.table, column: 'id' })]),
    type: schema.string({ trim: true }, [rules.maxLength(50)]),
    fileInfo: schema.object.optional().anyMembers(),
    storeInfo: schema.object.optional().anyMembers(),
    meta: schema.object.optional().anyMembers(),
    uploadedBy: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.required': 'Document type is required',
  };
}
