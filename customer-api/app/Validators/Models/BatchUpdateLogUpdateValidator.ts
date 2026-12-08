import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Admin from 'App/Models/Admin';
import BatchUpdate from 'App/Models/BatchUpdate';
import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';

export default class BatchUpdateLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    batchId: schema.number.optional([
      rules.exists({
        table: BatchUpdate.table,
        column: 'id',
      }),
    ]),
    documentId: schema.number.optional([
      rules.exists({
        table: Document.table,
        column: 'id',
      }),
    ]),
    adminId: schema.number.optional([rules.exists({ table: Admin.table, column: 'id' })]),
    success: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'batchId.number': 'Please enter Id',
    'batchId.exists': 'Please submit a valid Id',
    'documentId.required': 'Document Id is required',
    'documentId.exists': 'Enter a valid Document Id',
    'adminId.exists': 'Please provide a valid admin id',
  };
}
