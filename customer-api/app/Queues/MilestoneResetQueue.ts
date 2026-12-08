import { BaseKafkaQueue } from './BaseKafkaQueue';
import MilestoneResetQueueLog from 'App/Models/MilestoneResetQueueLog';
import Customer from 'App/Models/Customer';
import ResetMilestonesService from 'App/Services/RewardMilestoneService';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';

export type MilestoneResetPayloadType = {
  milestoneResetQueueLogId: number;
};

class MilestoneResetQueue extends BaseKafkaQueue<MilestoneResetPayloadType> {
  public async send(customerId: number): Promise<void> {
    const log = await MilestoneResetQueueLog.validateCreate({
      customerId,
    });
    try {
      await this.add({ milestoneResetQueueLogId: log.id });
    } catch (error) {
      await MilestoneResetQueueLog.validateUpdate(log.id, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
    }
  }

  public async retry({ milestoneResetQueueLogId }: MilestoneResetPayloadType): Promise<void> {
    try {
      await this.add({ milestoneResetQueueLogId });
    } catch (error) {
      await MilestoneResetQueueLog.validateUpdate(milestoneResetQueueLogId, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
    }
  }

  public async process({ milestoneResetQueueLogId }: MilestoneResetPayloadType): Promise<boolean> {
    const log = await MilestoneResetQueueLog.find(milestoneResetQueueLogId);
    if (!log) {
      return false;
    }

    if (log.processed) {
      return true;
    }

    try {
      const customer = await Customer.find(log.customerId);
      if (!customer) {
        throw new Error('Customer not found');
      }

      await ResetMilestonesService.resetMilestoneForCustomer(customer);

      Object.assign(log, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });

      await log.save();
      return true;
    } catch (error) {
      await MilestoneResetQueueLog.validateUpdate(log.id, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: Utils.collectionToString(error.messages || error.message || error),
      });
      return false;
    }
  }
}

export default new MilestoneResetQueue();
