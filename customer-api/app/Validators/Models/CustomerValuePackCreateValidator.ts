import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import Document from 'App/Models/Document';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';

export default class CustomerValuePackCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerValuePack.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    valuePackId: schema.string({ trim: true }),
    valuePack: schema.object().anyMembers(),
    meta: schema.object.nullableAndOptional().anyMembers(),
    transactionStatus: schema.enum(Object.values(PaymentTransactionStatusEnum)),
    startDate: schema.date.optional(),
    expiryDate: schema.date.optional(),
    remark: schema.string.optional(),
    price: schema.number.optional(),
    isTermsAccepted: schema.boolean(),
    orderId: schema.string.optional(),
    isRefunded: schema.boolean.optional(),
    wasSuccess: schema.boolean.optional(),
    transactionId: schema.number.optional(),
    documentId: schema.number.optional([rules.exists({ table: Document.table, column: 'id' })]),
    invoiceNumber: schema.number.optional(),
    isDeleted: schema.boolean.optional(),
    retryCount: schema.number(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'valuePackId.required': 'Value pack Id is required',
    'valuePack.required': 'Value pack is required',
    'transactionStatus.required': 'Transaction status is required',
    'startDate.required': 'value pack start date is required',
    'isTermsAccepted.required': 'Please accept Terms and Conditions.',
    'retryCount.required': 'Retry count is required',
  };
}
