import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { RewardAnalysisReportGenerationPayloadType } from 'App/Queues/RewardAnalysisReportsQueue';

export default class RewardAnalysisReportsQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_reward_analysis_reports_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public params: RewardAnalysisReportGenerationPayloadType;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public meta: Record<string, unknown>;

  @column()
  public errorDetails: Record<string, unknown>;
}
