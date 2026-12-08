import { belongsTo, BelongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import {
  CustomerSbmTransactionSubTypeEnum,
  CustomerSbmTransactionTypeEnum,
  SpenseEventNamesEnum,
} from 'Contracts/enums/SbmSpense';
import Customer from './Customer';

export default class CustomerSbmTransactionLedger extends BaseNumberIdModel {
  public static table = 'tbl_customer_sbm_transaction_ledger';

  @column()
  public customerId: number;

  @column()
  public type: CustomerSbmTransactionTypeEnum;

  @column()
  public subType: CustomerSbmTransactionSubTypeEnum;

  @column()
  public utilizationReceived: number;

  @column()
  public threshold: number;

  @column()
  public creditLimit: number;

  @column()
  public transactionValue: number;

  @column()
  public totalUtilized: number;

  @column()
  public totalUtilization: number;

  @column()
  public availableLimit: number;

  @column()
  public customerSpenseTimelineId: number;

  @column()
  public eventName: SpenseEventNamesEnum;

  @column()
  public isManualEntry: boolean;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;
}
