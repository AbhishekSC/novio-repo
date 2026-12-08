import { column, beforeCreate } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';
import { OliveUpiApiFeatureEnum } from 'Contracts/enums/OliveUpi';
import Utils from 'App/Utils/Utils';
import BaseStringIdModel from './BaseStringIdModel';

export default class UpiTransaction extends BaseStringIdModel {
  public static table = 'tbl_upi_transactions';

  public get disableAuditLog(): boolean {
    return true;
  }

  public get disableIdGeneration(): boolean {
    return false;
  }

  @column({ isPrimary: true })
  public id: string;

  @column()
  public customerId: number;

  @column()
  public oliveUpiWebhookLogId: number;

  @column()
  public url: string;

  @column()
  public api: string;

  @column()
  public result: string;

  @column()
  public purposeCode: string;

  @column()
  public subType: string;

  @column()
  public code: string;

  @column()
  public tranType: string;

  @column()
  public category: string;

  @column()
  public apiFeature: OliveUpiApiFeatureEnum;

  @column()
  public apiSubFeature: string;

  @column()
  public novioId: string;

  @column()
  public transactionId: string;

  @column()
  public txnId: string;

  @column()
  public rrn: string;

  @column.dateTime()
  public timestamp: DateTime;

  @column()
  public prodType: string;

  @column()
  public refUrl: string;

  @column()
  public amount: string;

  @column()
  public errorCode: string;

  @column()
  public errorMessage: string;

  @column()
  public remarks: string;

  @column()
  public orderId: string;

  @column()
  public apiType: string;

  @column()
  public initmode: string;

  @column()
  public payerVpa: string;

  @column()
  public payerIfsc: string;

  @column()
  public payerAccountType: string;

  @column()
  public payerMobile: string;

  @column()
  public payerAccountNumber: string;

  @column()
  public payerMcc: string;

  @column()
  public payerName: string;

  @column()
  public payeeVpa: string;

  @column()
  public payeeIfsc: string;

  @column()
  public payeeMcc: string;

  @column()
  public payeeAccountType: string;

  @column()
  public payeeName: string;

  @column()
  public payeeAccountNumber: string;

  @column()
  public payeeMobile: string;

  @column()
  public accountType: string;

  @column()
  public bankIfsc: string;

  @column()
  public bankName: string;

  @column()
  public vpaHandle: string;

  @column()
  public profileVpa: string;

  @column()
  public name: string;

  @column()
  public mobile: string;

  @column()
  public accountNumber: string;

  @column()
  public mandateUmn: string;

  @column()
  public mandateName: string;

  @column()
  public mandateType: string;

  @column()
  public recurrence: string;

  @column()
  public validityStart: string;

  @column()
  public validityEnd: string;

  @column()
  public amountRule: string;

  @column()
  public amountRuleValue: string;

  @column()
  public seqNum: string;

  @column()
  public initiatedBy: string;

  @column()
  public blockFund: string;

  @column()
  public ruleType: string;

  @column()
  public ruleValue: string;

  @column()
  public shareToPayee: string;

  @column()
  public expiryTime: string;

  @column()
  public adjCode: string;

  @column()
  public adjFlag: string;

  @column()
  public adjRemarks: string;

  @column()
  public complaintResolved: boolean;

  @column()
  public txnDirection: string;

  @column()
  public paymentType: string;

  @column()
  public isNovioCardTxn: boolean;

  @column()
  public bankPartner: string;

  @column()
  public isUpiLitePayment: boolean;

  @column()
  public liteSubType: string;

  @column()
  public accountLinkType: string;

  @column()
  public mandateStage: string;

  @column()
  public isFirstUpiPayment: boolean;

  @column()
  public isFirstNovioCreditTransaction: boolean;

  @column()
  public collectStatus: string;

  @column()
  public isNovioCardLinked: boolean;

  @column()
  public novioCardIssuer: string | null;

  @column()
  public isFirstAccountLinked: boolean;

  @beforeCreate()
  public static async generateId(model: UpiTransaction): Promise<void> {
    if (model.disableIdGeneration) {
      return;
    }
    model.id = model.id !== undefined ? model.id : Utils.uniqueString(20);
  }
}
