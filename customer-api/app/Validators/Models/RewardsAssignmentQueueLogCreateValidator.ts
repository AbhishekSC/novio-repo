import { schema, rules } from '@ioc:Adonis/Core/Validator';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Customer from 'App/Models/Customer';
import RewardsAssignmentQueueLog from 'App/Models/RewardsAssignmentQueueLog';
import Utils from 'App/Utils/Utils';
import { RewardsAssignmentStatusEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';

export default class RewardsAssignmentQueueLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: RewardsAssignmentQueueLog.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    voucherId: schema.string([rules.exists({ table: VoucherMasterV2.table, column: 'id' })]),
    voucherPartner: schema.enum(Object.values(VoucherPartnerEnum)),
    transactionId: schema.number([rules.exists({ table: PaymentTransaction.table, column: 'id' })]),
    processed: schema.boolean.optional(),
    processedAt: schema.date.optional(),
    error: schema.boolean.optional(),
    assignmentStatus: schema.enum(Object.values(RewardsAssignmentStatusEnum)),
    errorAt: schema.date.optional(),
    errorDetails: schema.string.optional(),
    remark: schema.string.optional(),
    retryCount: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'transactionId.required': 'Transaction id is required',
    'transactionId.exists': 'Enter a valid transaction',
    'voucherId.required': 'Voucher id is required',
    'voucherId.exists': 'Please provide a valid voucher id',
    'assignmentStatus.required': 'Assignment Status is required',
    'assignmentStatus.enum': 'Enter a valid rewards assignment status',
    'voucherPartner.required': 'Voucher partner is required',
    'voucherPartner.enum': 'Enter a valid voucher partner',
  };
}
