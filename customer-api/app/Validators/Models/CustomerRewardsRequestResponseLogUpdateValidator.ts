import { rules, schema } from '@ioc:Adonis/Core/Validator';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { EdenRedStepEnum, QwikCilverStepEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';

export default class CustomerRewardsRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional([rules.exists({ table: Customer.table, column: 'id' })]),
    voucherId: schema.string.optional({ trim: true }, [rules.exists({ table: VoucherMasterV2.table, column: 'id' })]),
    transactionId: schema.number.optional([rules.exists({ table: PaymentTransaction.table, column: 'id' })]),
    step: schema.enum.optional([...Object.values(EdenRedStepEnum), ...Object.values(QwikCilverStepEnum)]),
    voucherPartner: schema.enum.optional(Object.values(VoucherPartnerEnum)),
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
    'customerId.exists': 'Enter a valid Customer id',
    'voucherId.exists': 'Enter a valid Voucher id',
    'transactionId.exists': 'Enter a valid transaction id',
    'step.enum': 'Enter a valid Step',
    'voucherPartner.enum ': 'Enter a valid Voucher Partner',
  };
}
