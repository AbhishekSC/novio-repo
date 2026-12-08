import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import SbmRewardsQueueLog from 'App/Models/SbmRewardsQueueLog';
import MonitoringService from 'App/Services/MonitoringService';
import SpenseService, { SpenseStatusEnum } from 'App/Libraries/Spense';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import EarnedRewardsQueue from './EarnedRewardsQueue';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';

export type SbmRewardsQueueOptions = {
  page: number;
  limit: number;
  groupId: string;
  requestDate: string;
};

export enum SbmRewardsQueueStatusEnum {
  QUEUED = 'QUEUED',
  DATA_RECEIVED = 'DATA_RECEIVED',
  SUCCESS = 'SUCCESS',
}

type SbmRewardsQueuePayloadType = { sbmRewardsQueueLogId: number };

class SbmRewardsQueue extends BaseKafkaQueue<SbmRewardsQueuePayloadType> {
  protected async storeError(
    { sbmRewardsQueueLogId }: SbmRewardsQueuePayloadType,
    error: Record<string, unknown>,
  ): Promise<void> {
    await SbmRewardsQueueLog.validateUpdate(sbmRewardsQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: { error },
    });
    MonitoringService.logMetric({
      code: MonitoringCode.SBM_REWARDS_QUEUE,
      status: 'error',
      error,
    });
  }

  public async send(options: SbmRewardsQueueOptions): Promise<void> {
    const sbmRewardsQueueLog = await SbmRewardsQueueLog.validateCreate({
      ...options,
      retryCount: 0,
      status: SbmRewardsQueueStatusEnum.QUEUED,
    });
    try {
      await this.add({ sbmRewardsQueueLogId: sbmRewardsQueueLog.id });
    } catch (error) {
      await this.storeError({ sbmRewardsQueueLogId: sbmRewardsQueueLog.id }, error);
    }
  }

  public async retry({ sbmRewardsQueueLogId }: SbmRewardsQueuePayloadType): Promise<void> {
    try {
      await this.add({ sbmRewardsQueueLogId });
    } catch (error) {
      await this.storeError({ sbmRewardsQueueLogId }, error);
    }
  }

  public async process({ sbmRewardsQueueLogId }: SbmRewardsQueuePayloadType): Promise<boolean> {
    const sbmRewardsQueueLog = await SbmRewardsQueueLog.findOneBy({ id: sbmRewardsQueueLogId });
    if (!sbmRewardsQueueLog) {
      return false;
    }

    if (sbmRewardsQueueLog.processed) {
      return true;
    }

    try {
      const { limit, page, requestDate } = sbmRewardsQueueLog;
      const sbmRewardsCoins = await SpenseService.getSbmRewardsCoins({
        request: {
          limit,
          page,
          date: requestDate,
        },
        sbmRewardsQueueLogId: sbmRewardsQueueLog.id,
      });
      if (sbmRewardsCoins.status === SpenseStatusEnum.SUCCESS && sbmRewardsCoins.response) {
        Object.assign(sbmRewardsQueueLog, {
          status: SbmRewardsQueueStatusEnum.DATA_RECEIVED,
          response: sbmRewardsCoins.response,
        });
        await sbmRewardsQueueLog.save();

        const { response } = sbmRewardsCoins.response;
        if (response?.length) {
          for (const userPointDetails of response) {
            await EarnedRewardsQueue.send({
              payload: userPointDetails,
              rewardsEarnedDate: DateTime.fromISO(requestDate, { zone: 'utc' }).toJSDate(),
              source: RewardsSourceEnum.SBM,
              sourceRewardsQueueLogId: sbmRewardsQueueLog.id,
            });
          }
        }
      } else {
        throw 'Error at API call';
      }

      Object.assign(sbmRewardsQueueLog, {
        status: SbmRewardsQueueStatusEnum.SUCCESS,
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });
      await sbmRewardsQueueLog.save();
      return true;
    } catch (error) {
      await this.storeError({ sbmRewardsQueueLogId: sbmRewardsQueueLog.id }, error);
      return false;
    }
  }
}

export default new SbmRewardsQueue();
