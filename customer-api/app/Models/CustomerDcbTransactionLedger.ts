import { belongsTo, BelongsTo, column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import {
  CustomerDcbTransactionSubTypeEnum,
  CustomerDcbTransactionTypeEnum,
  DcbSpenseEventNameEnum,
} from 'Contracts/enums/DcbSpense';
import Customer from './Customer';

export default class CustomerDcbTransactionLedger extends BaseNumberIdModel {
  public static table = 'tbl_customer_dcb_transaction_ledger';

  @column()
  public customerId: number;

  @column()
  public type: CustomerDcbTransactionTypeEnum;

  @column()
  public subType: CustomerDcbTransactionSubTypeEnum;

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
  public dcbTimelineId: number;

  @column()
  public eventName: DcbSpenseEventNameEnum;

  @column()
  public isManualEntry: boolean;

  @belongsTo(() => Customer)
  public customer: BelongsTo<typeof Customer>;
}
