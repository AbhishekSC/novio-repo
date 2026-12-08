import { column } from '@ioc:Adonis/Lucid/Orm';
import { DcbQueueStatusEnum, DcbSpenseEventNameEnum } from 'Contracts/enums/DcbSpense';
import { SpenseDecryptedDataType } from 'Contracts/types/Spense';
import { DateTime } from 'luxon';
import BaseNumberIdModel from './BaseNumberIdModel';

export default class CustomerDcbTransactionLedgerQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_customer_dcb_transaction_ledger_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public event: DcbSpenseEventNameEnum;

  @column()
  public eventDetails: SpenseDecryptedDataType | Record<string, unknown>;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime | null;

  @column()
  public errorDetails: Record<string, unknown>;

  @column()
  public retryCount: number;

  @column()
  public remark: string;

  @column()
  public eventReceivedDate: DateTime | null;

  @column()
  public dcbTimelineId: number;

  @column()
  public status: DcbQueueStatusEnum;
}
