import { column } from '@adonisjs/lucid/orm';
import BaseEnhancedModel from './base_enhanced_model.ts';
import { UpiApiFeatureEnum, UpiApiSubFeatureEnum } from '#contracts/enums/upi';

export default class UpiTransaction extends BaseEnhancedModel {
  public static readonly table = 'tbl_upi_transactions';

  @column()
  declare novioCode: string;

  @column()
  declare upiWebhookLogId: string;

  @column()
  declare api: string;

  @column()
  declare result: string;

  @column()
  declare purposeCode: string;

  @column()
  declare subType: string;

  @column()
  declare code: string;

  @column()
  declare tranType: string;

  @column()
  declare category: string;

  @column()
  declare apiFeature: UpiApiFeatureEnum;

  @column()
  declare apiSubFeature: UpiApiSubFeatureEnum;

  @column()
  declare transactionId: string;

  @column()
  declare txnId: string;

  @column()
  declare rrn: string;

  @column()
  declare timestamp: string;

  @column()
  declare prodType: string;

  @column()
  declare refUrl: string;

  @column()
  declare amount: string;

  @column()
  declare errorCode: string;

  @column()
  declare errorMessage: string;

  @column()
  declare remarks: string;

  @column()
  declare orderId: string;

  @column()
  declare urlType: string;

  @column()
  declare initmode: string;

  @column()
  declare payerVpa: string;

  @column()
  declare payerIfsc: string;

  @column()
  declare payerAccountType: string;

  @column()
  declare payerMobile: string;

  @column()
  declare payerAccountNumber: string;

  @column()
  declare payerMcc: string;

  @column()
  declare payerName: string;

  @column()
  declare payeeVpa: string;

  @column()
  declare payeeIfsc: string;

  @column()
  declare payeeMcc: string;

  @column()
  declare payeeAccountType: string;

  @column()
  declare payeeName: string;

  @column()
  declare payeeAccountNumber: string;

  @column()
  declare payeeMobile: string;

  @column()
  declare accountType: string;

  @column()
  declare bankIfsc: string;

  @column()
  declare bankName: string;

  @column()
  declare vpaHandle: string;

  @column()
  declare profileVpa: string;

  @column()
  declare name: string;

  @column()
  declare mobile: string;

  @column()
  declare accountNumber: string;

  @column()
  declare mandateUmn: string;

  @column()
  declare mandateName: string;

  @column()
  declare mandateType: string;

  @column()
  declare recurrence: string;

  @column()
  declare validityStart: string;

  @column()
  declare validityEnd: string;

  @column()
  declare amountRule: string;

  @column()
  declare amountRuleValue: string;

  @column()
  declare seqNum: string;

  @column()
  declare initiatedBy: string;

  @column()
  declare blockFund: string;

  @column()
  declare ruleType: string;

  @column()
  declare ruleValue: string;

  @column()
  declare shareToPayee: string;

  @column()
  declare expiryTime: string;

  @column()
  declare adjCode: string;

  @column()
  declare adjFlag: string;

  @column()
  declare adjRemarks: string;

  @column()
  declare complaintResolved: string;

  @column()
  declare txnDirection: string;

  @column()
  declare paymentType: string;

  @column()
  declare isNovioCardTxn: boolean;

  @column()
  declare bankPartner: string;

  @column()
  declare isUpiLitePayment: boolean;

  @column()
  declare liteSubType: string;

  @column()
  declare accountLinkType: string;

  @column()
  declare mandateStage: string;

  @column()
  declare isFirstUpiPayment: boolean;

  @column()
  declare isFirstNovioCreditTransaction: boolean;

  @column()
  declare collectStatus: string;

  @column()
  declare isNovioCardLinked: boolean;

  @column()
  declare novioCardIssuer: string | null;

  @column()
  declare isFirstAccountLinked: boolean;
}
