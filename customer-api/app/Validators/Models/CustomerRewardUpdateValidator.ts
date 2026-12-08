import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Document from 'App/Models/Document';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import Utils from 'App/Utils/Utils';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import { RewardsStatusEnum } from 'Contracts/enums/Vouchers';

export default class CustomerRewardsUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    transactionStatus: schema.enum.optional(Object.values(PaymentTransactionStatusEnum)),
    status: schema.enum.optional(Object.values(RewardsStatusEnum)),
    startDate: schema.date.optional(),
    expiryDate: schema.date.optional(),
    orderId: schema.string.optional({ trim: true }),
    rewardTransactionId: schema.number.optional([rules.exists({ table: RewardsTransaction.table, column: 'id' })]),
    documentId: schema.number.optional([rules.exists({ table: Document.table, column: 'id' })]),
    invoiceNumber: schema.number.optional(),
    isDeleted: schema.boolean.optional(),
    isSbmCoinUsageSynced: schema.boolean.optional(),
    isDcbCoinUsageSynced: schema.boolean.optional(),
    meta: schema.object.optional().members({
      responseReferenceNo: schema.string.optional(),
      responseOrderId: schema.string.optional(),
      xCorrelationId: schema.string.optional(),
    }),
    redemptionDetails: schema.object.optional().members({
      cardNumber: schema.string.optional(),
      cardPin: schema.string.optional(),
      activationCode: schema.string.optional(),
      validity: schema.date.optional(),
      voucherCode: schema.string.optional(),
      issuanceDate: schema.string.optional(),
      activationUrl: schema.string.optional(),
      addToSamsungWallet: schema.string.optional(),
      pinCode: schema.string.optional(),
      voucherSettlementRef: schema.string.optional(),
      labels: schema.object.optional().anyMembers(),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'transactionStatus.enum': 'Enter valid Transaction Status',
    'status.enum': 'Enter a valid  Status',
    'documentId.exists': 'Enter a valid document id',
    'rewardTransactionId.exists': 'Invalid Reward Transaction Id',
  };
}
