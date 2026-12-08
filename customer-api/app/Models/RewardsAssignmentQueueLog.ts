import { RewardsAssignmentStatusEnum, VoucherPartnerEnum } from 'Contracts/enums/Vouchers';
import BaseNumberIdModel from './BaseNumberIdModel';
import { column } from '@ioc:Adonis/Lucid/Orm';
import { DateTime } from 'luxon';

export default class RewardsAssignmentQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_rewards_assignment_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public customerId: number;

  @column()
  public voucherId: string;

  @column()
  public transactionId: number;

  @column()
  public voucherPartner: VoucherPartnerEnum;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: string;

  @column()
  public retryCount: number;

  @column()
  public remark: string;

  @column()
  public assignmentStatus: RewardsAssignmentStatusEnum;
}
