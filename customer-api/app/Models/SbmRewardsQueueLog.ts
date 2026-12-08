import { column } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from './BaseNumberIdModel';
import { DateTime } from 'luxon';
import { SbmRewardsQueueStatusEnum } from 'App/Queues/SbmRewardsQueue';
import { SbmRewardsPointType } from 'App/Libraries/Spense/contract';

export type SbmRewardsFetchResponseTypes = {
  page: number;
  limit: number;
  totalPages: number;
  totalRecords: number;
  status: string;
  response: {
    user: string;
    points_type: SbmRewardsPointType[];
  }[];
};

export default class SbmRewardsQueueLog extends BaseNumberIdModel {
  public static table = 'tbl_sbm_rewards_queue_logs';

  public get disableAuditLog(): boolean {
    return true;
  }

  @column()
  public groupId: string;

  @column()
  public page: number;

  @column()
  public limit: number;

  @column()
  public requestDate: string;

  @column()
  public status: SbmRewardsQueueStatusEnum;

  @column()
  public response: SbmRewardsFetchResponseTypes;

  @column()
  public processed: boolean;

  @column()
  public processedAt: DateTime;

  @column()
  public error: boolean;

  @column()
  public errorAt: DateTime;

  @column()
  public errorDetails: Record<string, unknown>;

  @column()
  public retryCount: number;
}
