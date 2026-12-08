import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Admin from 'App/Models/Admin';
import Utils from 'App/Utils/Utils';

export default class CommentCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    modelId: schema.number(),
    modelName: schema.string(),
    remark: schema.string({ trim: true }, [rules.maxLength(250)]),
    meta: schema.object.optional().anyMembers(),
    adminId: schema.number([rules.exists({ table: Admin.table, column: Admin.columnName('id') })]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'modelId.required': 'ModelId is required',
    'modelName.required': 'ModelName is required',
    'remark.required': 'Please provide valid remark',
    'remark.maxLength': ' Remark can be max {{ options.maxLength }} characters long',
    'adminId.required': 'AdminId is required',
    'adminId.exist': 'Invalid admin',
  };
}
