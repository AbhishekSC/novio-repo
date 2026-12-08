import { schema, rules } from '@ioc:Adonis/Core/Validator';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Customer from 'App/Models/Customer';
import CustomerRewardsRequestResponseLog from 'App/Models/CustomerRewardsRequestResponseLog';
import Utils from 'App/Utils/Utils';
import { EdenRedStepEnum, HubbleStepEnum, QwikCilverStepEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';

export default class CustomerRewardsRequestResponseLogCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerRewardsRequestResponseLog.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    voucherId: schema.string({ trim: true }, [rules.exists({ table: VoucherMasterV2.table, column: 'id' })]),
    transactionId: schema.number([rules.exists({ table: PaymentTransaction.table, column: 'id' })]),
    step: schema.enum([
      ...Object.values(EdenRedStepEnum),
      ...Object.values(QwikCilverStepEnum),
      ...Object.values(HubbleStepEnum),
    ]),
    voucherPartner: schema.enum(Object.values(VoucherPartnerEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional(),
    response: schema.object.optional().anyMembers(),
    errorCode: schema.string.optional(),
    httpStatus: schema.number.optional(),
    responseRaw: schema.string.optional(),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'customerId.exists': 'Enter a valid Customer id',
    'voucherId.required': 'Voucher id is required',
    'voucherId.exists': 'Enter a valid Voucher id',
    'transactionId.required': 'Transaction id is required',
    'transactionId.exists': 'Enter a valid transaction id',
    'step.required': 'Step is required',
    'step.enum': 'Enter a valid Step',
    'voucherPartner.required': 'Voucher Partner is required',
    'voucherPartner.enum ': 'Enter a valid Voucher Partner',
  };
}
