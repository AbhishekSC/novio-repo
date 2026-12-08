import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import ReferEarnCoinsProcessQueue from 'App/Queues/ReferEarnCoinsProcessQueue';
import ReferEarnPayoutReport, { ReferEarnPayoutReportTypeEnum } from 'App/Reports/ReferEarnPayoutReport';
import Utils from 'App/Utils/Utils';
import { JourneyStatusEnum, ReferEarnRecipientEnum } from 'Contracts/enums/ReferEarnEnum';
import { CountType } from 'Contracts/types/Core';

type ReferEarnCoinsProcessRowType = {
  id: number;
  referrerId: number;
  refereeId: number;
  recipientType: ReferEarnRecipientEnum;
};

export default class ReferEarnCoinsProcess extends BaseCommand {
  public static commandName = 'refer-earn:coins-process';

  public static description = 'Queue Refer Earn coins processing for finance period referral reward transactions';

  @flags.string({ description: 'From date (YYYY-MM-DD)' })
  public date: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('REFER EARN COINS PROCESS STARTED!!!');

    const startTime = process.hrtime.bigint();
    const batchSize = 500;
    const report = new ReferEarnPayoutReport();
    const { startDate, endDate } = report.getDateRange(ReferEarnPayoutReportTypeEnum.FINANCE, this.date);

    const [{ count }] = await ReferralRewardTransaction.query()
      .pojo<CountType>()
      .count('* as count')
      .where(ReferralRewardTransaction.columnName('journeyStatus'), JourneyStatusEnum.CARD_ISSUED)
      .andWhere(ReferralRewardTransaction.columnName('novioCoinProcessed'), false)
      .andWhere(ReferralRewardTransaction.columnName('novioCoin'), '>', 0)
      .whereBetween(ReferralRewardTransaction.queryColumn('createdAt'), [startDate, endDate]);

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const offset = index * batchSize;
      const transactions = await ReferralRewardTransaction.query()
        .select([
          `${ReferralRewardTransaction.columnName('id')} as id`,
          `${ReferralRewardTransaction.columnName('referrerId')} as referrerId`,
          `${ReferralRewardTransaction.columnName('refereeId')} as refereeId`,
          `${ReferralRewardTransaction.columnName('recipientType')} as recipientType`,
        ])
        .pojo<ReferEarnCoinsProcessRowType>()
        .where(ReferralRewardTransaction.columnName('journeyStatus'), JourneyStatusEnum.CARD_ISSUED)
        .andWhere(ReferralRewardTransaction.columnName('novioCoinProcessed'), false)
        .andWhere(ReferralRewardTransaction.columnName('novioCoin'), '>', 0)
        .whereBetween(ReferralRewardTransaction.queryColumn('createdAt'), [startDate, endDate])
        .orderBy(ReferralRewardTransaction.queryColumn('id'))
        .offset(offset)
        .limit(batchSize);

      for (const [entry, transaction] of transactions.entries()) {
        const customerId =
          transaction.recipientType === ReferEarnRecipientEnum.REFEREE ? transaction.refereeId : transaction.referrerId;

        await ReferEarnCoinsProcessQueue.send({
          customerId,
          referralEarnTransactionId: transaction.id,
          params: {
            source: 'finance',
            startDate,
            endDate,
          },
        });

        this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }

    const endTime = process.hrtime.bigint();
    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('REFER EARN COINS PROCESS STOPPED!!!');
    process.exit();
  }
}
