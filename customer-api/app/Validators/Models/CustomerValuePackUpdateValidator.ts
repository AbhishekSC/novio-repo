import { schema, rules } from '@ioc:Adonis/Core/Validator';

import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';

export default class CustomerValuePackUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    valuePack: schema.object.optional().anyMembers(),
    meta: schema.object.nullableAndOptional().anyMembers(),
    transactionStatus: schema.enum.optional(Object.values(PaymentTransactionStatusEnum)),
    startDate: schema.date.optional(),
    expiryDate: schema.date.optional(),
    remark: schema.string.optional(),
    price: schema.number.optional(),
    isTermsAccepted: schema.boolean.optional(),
    orderId: schema.string.optional(),
    isRefunded: schema.boolean.optional(),
    wasSuccess: schema.boolean.optional(),
    transactionId: schema.number.optional(),
    documentId: schema.number.optional([rules.exists({ table: Document.table, column: 'id' })]),
    invoiceNumber: schema.number.optional(),
    isDeleted: schema.boolean.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
