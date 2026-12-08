import { BaseModel, column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import { RewardsAssignmentStatusEnum, VoucherPartnerEnum } from '#contracts/enums/vouchers';

export default class RewardsAssignmentQueueLog extends BaseModel {
  public static readonly table = 'tbl_rewards_assignment_queue_logs';

  @column({ isPrimary: true })
  declare id: number;

  @column()
  declare customerId: number;

  @column()
  declare voucherId: string;

  @column()
  declare transactionId: number;

  @column()
  declare voucherPartner: VoucherPartnerEnum;

  // Persisted once at creation (from the live payment-success Kafka event, or
  // from the reprocess-queue's fresh-creation path) so retries never need to
  // re-fetch the customer's profile from anywhere — they just read it back
  // off this same row.
  @column()
  declare customerName: string | null;

  @column()
  declare mobileNumber: string | null;

  @column()
  declare processed: boolean;

  @column.dateTime()
  declare processedAt: DateTime | null;

  @column()
  declare error: boolean;

  @column.dateTime()
  declare errorAt: DateTime | null;

  @column()
  declare errorDetails: string | null;

  @column()
  declare retryCount: number;

  @column()
  declare remark: string | null;

  @column()
  declare assignmentStatus: RewardsAssignmentStatusEnum;

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime;

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime;
}
