import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Admin from 'App/Models/Admin';
import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';
import { LenderMisBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';

export default class BatchUpdateUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    documentId: schema.number.optional([rules.exists({ table: Document.table, column: 'id' })]),
    adminId: schema.number.optional([rules.exists({ table: Admin.table, column: 'id' })]),
    totalCount: schema.number.optional(),
    successCount: schema.number.optional(),
    errorCount: schema.number.optional(),
    isComplete: schema.boolean.optional(),
    type: schema.enum.optional(Object.values(LenderMisBatchUpdateTypeEnum)),
    lenderId: schema.string.optional([rules.requiredWhen('type', 'in', [LenderMisBatchUpdateTypeEnum.LENDER_MIS])]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'documentId.exists': 'Enter a valid Document Id',
    'adminId.exists': 'Please select a valid Admin',
    'type.enum': 'Please enter a valid type',
    'lenderid.requiredWhen': 'Lender is required',
  };
}
