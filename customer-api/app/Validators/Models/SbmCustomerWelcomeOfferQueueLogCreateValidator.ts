import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Admin from 'App/Models/Admin';
import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';

export default class SbmCustomerWelcomeOfferQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    documentId: schema.number([
      rules.exists({
        table: Document.table,
        column: 'id',
      }),
    ]),
    adminId: schema.number([rules.exists({ table: Admin.table, column: 'id' })]),
    success: schema.boolean.optional(),
    isCompleted: schema.boolean.optional(),
    error: schema.boolean.optional(),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'documentId.required': 'Document Id is required',
    'documentId.exists': 'Enter a valid document Id',
    'adminId.required': 'Admin Id is required',
    'adminId.exists': 'Please provide a valid admin id',
  };
}
