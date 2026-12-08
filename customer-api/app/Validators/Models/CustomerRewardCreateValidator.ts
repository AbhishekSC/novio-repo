import { schema, rules } from '@ioc:Adonis/Core/Validator';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import Customer from 'App/Models/Customer';
import CustomerReward from 'App/Models/CustomerReward';
import Document from 'App/Models/Document';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';

export default class CustomerRewardCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: CustomerReward.table, column: 'id' })]),
    customerId: schema.number([rules.exists({ table: Customer.table, column: 'id' })]),
    voucherId: schema.string({ trim: true }, [rules.exists({ table: VoucherMasterV2.table, column: 'id' })]),
    transactionStatus: schema.enum(Object.values(PaymentTransactionStatusEnum)),
    status: schema.enum(Object.values(RewardsStatusEnum)),
    startDate: schema.date.optional(),
    expiryDate: schema.date.optional(),
    remark: schema.string.optional({ trim: true }),
    amount: schema.number(),
    coins: schema.number(),
    orderId: schema.string.optional({ trim: true }),
    transactionId: schema.number([rules.exists({ table: PaymentTransaction.table, column: 'id' })]),
    rewardTransactionId: schema.number([rules.exists({ table: RewardsTransaction.table, column: 'id' })]),
    documentId: schema.number.optional([rules.exists({ table: Document.table, column: 'id' })]),
    invoiceNumber: schema.number.optional(),
    meta: schema.object.optional().members({
      responseReferenceNo: schema.string.optional(),
      responseOrderId: schema.string.optional(),
      xCorrelationId: schema.string.optional(),
    }),
    isDeleted: schema.boolean.optional(),
    isSbmCoinUsageSynced: schema.boolean.optional(),
    isDcbCoinUsageSynced: schema.boolean.optional(),
    redemptionDetails: schema.object.optional().members({
      cardNumber: schema.string.optional(),
      cardPin: schema.string.optional(),
      activationCode: schema.string.optional(),
      validity: schema.date.optional(),
      voucherCode: schema.string.optional(),
      issuanceDate: schema.string.optional(),
      activationUrl: schema.string.optional(),
      addToSamsungWallet: schema.string.optional(),
      labels: schema.object.optional().anyMembers(),
      pinCode: schema.string.optional(),
      voucherSettlementRef: schema.string.optional(),
    }),
    voucherDetails: schema.object().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer id is required',
    'customerId.exists': 'Please provide a valid customer id',
    'voucherId.exists': 'Please provide a valid voucher id',
    'documentId.exists': 'Please provide a valid document id',
    'voucherId.required': 'Voucher id is required',
    'transactionStatus.required': 'Transaction status is required',
    'transactionStatus.enum': 'Enter a valid Transaction Status',
    'startDate.required': 'Voucher start date is required',
    'status.required': 'Status is required',
    'status.enum': 'Enter a valid  Status',
    'amount.required': 'Amount is required',
    'coins.required': 'Coins are required',
    'transactionId.required': 'Transaction id is required',
    'transactionId.exists': 'Enter a valid transaction id',
    'rewardTransactionId.required': 'Reward Transaction id is required',
    'rewardTransactionId.exists': 'Invalid Reward Transaction Id',
  };
}
