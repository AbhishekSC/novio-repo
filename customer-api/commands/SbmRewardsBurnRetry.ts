import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import Customer from 'App/Models/Customer';
import { RewardsBurn, RewardsBurnRequestDataType } from 'App/Libraries/Spense/RewardsBurn';
import UsageSyncResultProducer from 'App/Kafka/Producers/UsageSyncResultProducer';
import { RewardsSourceEnum } from 'Contracts/enums/Rewards';

type RewardsBurnDataType = {
  id: number;
  customer_id: number;
  rewards_transaction_id: number;
  request: RewardsBurnRequestDataType;
};

export default class SbmRewardsBurnRetry extends BaseCommand {
  public static commandName = 'sbm:rewards-burn-retry';

  public static description =
    'Retry failed SBM rewards burn with step REDEEM_SBM_REWARD_COINS and response code REWARDS_SERVER_ISSUE';

  @flags.number({ description: 'Manually change the batch size of the log entries' })
  public batchSize: number;

  @flags.number({ description: 'Customer ID to retry for' })
  public customerId: number;

  @flags.string({ description: 'From Date (yyyy-MM-dd)' })
  public from: string;

  @flags.string({ description: 'To Date (yyyy-MM-dd)' })
  public to: string;

  @flags.array({ description: 'Specific SpenseRequestResponseLog IDs to retry' })
  public ids: string[];

  @flags.string({ description: 'Error type to filter logs for retry' })
  public errorType: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = Number(this.batchSize ?? 500);

    let startDate = DateTime.now().minus({ days: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    try {
      const [{ count: totalCount }] = await SpenseRequestResponseLog.query()
        .count('*')
        .pojo<CountType>()
        .where(SpenseRequestResponseLog.columnName('step'), SpenseStepEnum.REDEEM_SBM_REWARD_COINS)
        .andWhereRaw(`${SpenseRequestResponseLog.columnName('response')} ->> 'successCount' IS NULL`)
        .if(this.errorType, (ifQuery) => {
          if (this.errorType === 'REWARDS_SERVER_ISSUE') {
            ifQuery.andWhereRaw(
              `${SpenseRequestResponseLog.columnName('response')} ->> 'responseCode' = 'REWARDS_SERVER_ISSUE'`,
            );
          }
        })
        .if(this.customerId, (ifQuery) => {
          ifQuery.where(SpenseRequestResponseLog.columnName('customerId'), this.customerId);
        })
        .if(this.ids?.length, (ifQuery) => {
          ifQuery.whereIn(SpenseRequestResponseLog.columnName('id'), this.ids);
        })
        .if(startDate && endDate, (ifQuery) => {
          ifQuery.whereBetween(SpenseRequestResponseLog.queryColumn('createdAt'), [startDate, endDate]);
        });

      if (!totalCount) {
        this.logger.info('No records found to retry!');
        process.exit();
      }

      const totalBatches = Math.ceil(totalCount / batchSize);

      for (let i = 0; i < totalBatches; i++) {
        const offset = i * batchSize;

        const spenseLogs = await SpenseRequestResponseLog.query()
          .select([
            SpenseRequestResponseLog.columnName('id'),
            SpenseRequestResponseLog.columnName('customerId'),
            SpenseRequestResponseLog.columnName('rewardsTransactionId'),
            SpenseRequestResponseLog.columnName('request'),
          ])
          .pojo<RewardsBurnDataType>()
          .where(SpenseRequestResponseLog.columnName('step'), SpenseStepEnum.REDEEM_SBM_REWARD_COINS)
          .andWhereRaw(`${SpenseRequestResponseLog.columnName('response')} ->> 'successCount' IS NULL`)
          .if(this.errorType, (ifQuery) => {
            if (this.errorType === 'REWARDS_SERVER_ISSUE') {
              ifQuery.andWhereRaw(
                `${SpenseRequestResponseLog.columnName('response')} ->> 'responseCode' = 'REWARDS_SERVER_ISSUE'`,
              );
            }
          })
          .if(this.customerId, (ifQuery) => {
            ifQuery.where(SpenseRequestResponseLog.columnName('customerId'), this.customerId);
          })
          .if(this.ids?.length, (ifQuery) => {
            ifQuery.whereIn(SpenseRequestResponseLog.columnName('id'), this.ids);
          })
          .if(startDate && endDate, (ifQuery) => {
            ifQuery.whereBetween(SpenseRequestResponseLog.queryColumn('createdAt'), [startDate, endDate]);
          })
          .orderBy(SpenseRequestResponseLog.queryColumn('createdAt'))
          .offset(offset)
          .limit(batchSize);

        for (const [entry, spenseLog] of spenseLogs.entries()) {
          try {
            await this.retryRewardsBurn(spenseLog);
            this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + entry + 1, totalCount)}`);
          } catch (error) {
            this.logger.error(`Error processing spense log ${spenseLog.id}: ${error.message || error}`);
          }
        }
      }
    } catch (error) {
      this.logger.error(error);
    }

    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }

  private async retryRewardsBurn(spenseLog: RewardsBurnDataType): Promise<void> {
    const customer = await Customer.query().where(Customer.columnName('id'), spenseLog.customer_id).first();

    if (!customer) {
      throw new Error(`Customer not found for id: ${spenseLog.customer_id}`);
    }

    // Deliberately not re-validating spenseLog.rewards_transaction_id against
    // a local RewardsTransaction row: post-migration, that id was never
    // written locally in the first place (it's reward-service's own id,
    // already delivered once via USAGE_SYNC_BACK) — a local lookup here
    // always found nothing and blocked every retry before it could run.
    if (!spenseLog.request?.burnList?.[0]?.reward_burn) {
      throw new Error(`Redeemed coins not found in request for spense log id: ${spenseLog.id}`);
    }

    const rewardsBurn = new RewardsBurn();
    const rewardsBurnResponse = await rewardsBurn.call(spenseLog.request);

    if (rewardsBurnResponse.response?.successCount) {
      await Promise.all([
        // Reports the real outcome to reward-service, which now owns
        // CustomerReward — the old local CustomerReward.updateOneBy() here
        // matched zero rows for any post-migration purchase.
        UsageSyncResultProducer.send({
          source: RewardsSourceEnum.SBM,
          rewardTransactionId: spenseLog.rewards_transaction_id,
          synced: true,
        }),
        SpenseRequestResponseLog.validateUpdate(spenseLog.id, { ...rewardsBurnResponse }),
      ]);
    } else {
      throw new Error(`Rewards burn failed for spense log id: ${spenseLog.id}`);
    }
  }
}
