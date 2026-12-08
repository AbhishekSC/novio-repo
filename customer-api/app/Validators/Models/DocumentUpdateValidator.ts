import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class DocumentUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    fileInfo: schema.object.optional().anyMembers(),
    storeInfo: schema.object.optional().anyMembers(),
    meta: schema.object.optional().anyMembers(),
    uploadedBy: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
