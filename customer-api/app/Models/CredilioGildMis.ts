import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import Utils from 'App/Utils/Utils';

export default class CredilioGildMis extends BaseNumberIdModel {
  public static table = 'tbl_credilio_gild_mis';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public batchId: number;

  @column()
  public tenant: string;

  @column()
  public reportDate: string;

  @column()
  public contactNumber: string;

  @column()
  public creditLimitRange: string;

  @column()
  public gender: string;

  @column()
  public pincode: string;

  @column()
  public maritalStatus: string;

  @column()
  public ageBucket: string;

  @column()
  public topUpFdCount: string;

  @column()
  public topUpFdCountInCurrentMonth: string;

  @column()
  public cardIssueDate: string;

  @column()
  public statusChangeDate: string;

  @column()
  public billGeneratedDate: string;

  @column()
  public physicalCard: string;

  @column()
  public virtualCard: string;

  @column()
  public activeCard: string;

  @column()
  public closed: string;

  @column()
  public replaced: string;

  @column()
  public firstTransactionDone: string;

  @column()
  public transactionDoneInCurrentMonth: string;

  @column()
  public transactionAmountInCurrentMonthRange: string;

  @column()
  public atmAmountInCurrentMonthRange: string;

  @column()
  public atmCountInCurrentMonth: string;

  @column()
  public ecomPosAmountInCurrentMonthRange: string;

  @column()
  public ecomPosCountInCurrentMonth: string;

  @column()
  public creditAmountInCurrentMonthRange: string;

  @column()
  public transactionDoneInPreviousMonth: string;

  @column()
  public transactionAmountInPreviousMonthRange: string;

  @column()
  public atmAmountInPreviousMonthRange: string;

  @column()
  public atmCountInPreviousMonth: string;

  @column()
  public ecomPosAmountInPreviousMonthRange: string;

  @column()
  public ecomPosCountInPrevMonth: string;

  @column()
  public creditAmountInPreviousMonthRange: string;

  @column()
  public totalOutstandingRange: string;

  @column()
  public pendingAmountStatus: string;

  @column()
  public daysPastDue: string;

  @column()
  public isSmt: boolean;

  @column()
  public errorDetails: string;

  @column()
  public success: boolean;

  @column()
  public error: boolean;

  @column()
  public isValid: boolean;

  public generateUniqueId(): number {
    return Utils.uniqueNanoId();
  }
}
