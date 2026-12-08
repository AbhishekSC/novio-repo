import { schema, rules } from '@ioc:Adonis/Core/Validator';
import BatchUpdate from 'App/Models/BatchUpdate';
import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';
import Admin from 'App/Models/Admin';
import { LenderMisBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';

export default class BatchUpdateCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: BatchUpdate.table, column: 'id' })]),
    documentId: schema.number([rules.exists({ table: Document.table, column: 'id' })]),
    adminId: schema.number.optional([rules.exists({ table: Admin.table, column: 'id' })]),
    totalCount: schema.number.optional(),
    successCount: schema.number.optional(),
    errorCount: schema.number.optional(),
    isComplete: schema.boolean.optional(),
    type: schema.enum(Object.values(LenderMisBatchUpdateTypeEnum)),
    lenderId: schema.string.optional([rules.requiredWhen('type', 'in', [LenderMisBatchUpdateTypeEnum.LENDER_MIS])]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'documentId.required': 'Document Id is required',
    'documentId.exists': 'Enter a valid Document Id',
    'adminId.exists': 'Please select a valid Admin',
    'type.required': 'Type is required',
    'type.enum': 'Please enter a valid type',
    'lenderid.requiredWhen': 'Lender is required',
  };
}
