import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Database from '@ioc:Adonis/Lucid/Database';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import ReferralRewardTransaction from 'App/Models/ReferralRewardTransaction';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import Utils from 'App/Utils/Utils';
import { ReferEarnRecipientEnum } from 'Contracts/enums/ReferEarnEnum';
import { DateTime } from 'luxon';

type TransactionDataType = {
  referrer_id?: number;
  referee_id?: number;
  totalAmount: number;
  totalNovioCoin: number;
  totalReferralCount?: number;
};

export default class ReferEarnPayoutEvent extends BaseCommand {
  public static commandName = 'refer-earn:payout-event';

  public static description = 'ReferEarn Payout Event Report and send via email';

  public static settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Report type: finance or marketing' })
  public receiptType: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    if (!Object.values(ReferEarnRecipientEnum).includes(this.receiptType as ReferEarnRecipientEnum)) {
      this.logger.error(
        `Invalid type "${this.receiptType}". Allowed values: ${Object.values(ReferEarnRecipientEnum).join(', ')}`,
      );
      process.exit(1);
    }

    this.logger.info('REFER EARN PAYOUT EVENT STARTED!!!');

    const startTime = process.hrtime.bigint();
    const transactionData = await this.getTransactionData(this.receiptType as ReferEarnRecipientEnum);
    if (transactionData.length === 0) {
      this.logger.info('No transactions found for processing.');
      process.exit(0);
    }
    for (const [index, data] of transactionData.entries()) {
      try {
        if (this.receiptType === ReferEarnRecipientEnum.REFERRER) {
          await this.sentReferralEvent(data);
        } else {
          await this.sentRefereeEvent(data);
        }
      } catch (error) {
        this.logger.error(
          `Error processing transaction for ${this.receiptType} with id ${
            data.referrer_id ?? data.referee_id
          } at index ${index}: ${error}`,
        );
      }
      this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index + 1, transactionData.length)}`);
    }

    const endTime = process.hrtime.bigint();

    this.logger.info(`Execution time: ${Utils.ms(startTime, endTime)}`);
    this.logger.info('REFER EARN PAYOUT EVENT STOPPED!!!');
    process.exit();
  }

  public async getTransactionData(recipientType: ReferEarnRecipientEnum): Promise<TransactionDataType[]> {
    if (recipientType === ReferEarnRecipientEnum.REFERRER) {
      return ReferralRewardTransaction.query()
        .select(
          ReferralRewardTransaction.columnName('referrerId'),
          Database.raw(`SUM(${ReferralRewardTransaction.columnName('amount')}) as "totalAmount"`),
          Database.raw(`SUM(${ReferralRewardTransaction.columnName('novioCoin')}) as "totalNovioCoin"`),
          Database.raw(`COUNT(DISTINCT ${ReferralRewardTransaction.columnName('refereeId')}) as "totalReferralCount"`),
        )
        .pojo<TransactionDataType>()
        .where(ReferralRewardTransaction.columnName('recipientType'), ReferEarnRecipientEnum.REFERRER)
        .andWhere(ReferralRewardTransaction.columnName('eventProcessed'), false)
        .andWhere(ReferralRewardTransaction.columnName('amountProcessed'), true)
        .andWhere(ReferralRewardTransaction.columnName('novioCoinProcessed'), true)
        .andWhere(ReferralRewardTransaction.columnName('status'), 'SUCCESS')
        .groupBy(ReferralRewardTransaction.columnName('referrerId'));
    }

    return ReferralRewardTransaction.query()
      .select(
        ReferralRewardTransaction.columnName('refereeId'),
        Database.raw(`SUM(${ReferralRewardTransaction.columnName('amount')}) as "totalAmount"`),
        Database.raw(`SUM(${ReferralRewardTransaction.columnName('novioCoin')}) as "totalNovioCoin"`),
      )
      .pojo<TransactionDataType>()
      .where(ReferralRewardTransaction.columnName('recipientType'), recipientType)
      .andWhere(ReferralRewardTransaction.columnName('eventProcessed'), false)
      .andWhere(ReferralRewardTransaction.columnName('amountProcessed'), true)
      .andWhere(ReferralRewardTransaction.columnName('novioCoinProcessed'), true)
      .andWhere(ReferralRewardTransaction.columnName('status'), 'SUCCESS')
      .groupBy(ReferralRewardTransaction.columnName('refereeId'));
  }

  public async sentReferralEvent(eventData: TransactionDataType): Promise<void> {
    if (eventData.referrer_id) {
      await CleverTapQueue.send({
        customerId: eventData.referrer_id,
        totalReferralCount: eventData.totalReferralCount,
        totalReferralAmountEarned: eventData.totalAmount,
        totalReferralCoinEarned: eventData.totalNovioCoin,
        step: CleverTapEventEnum.MONTHLY_REFERRAL_PAYMENT_DISBURSED,
      });

      await MixPanelQueue.send({
        customerId: eventData.referrer_id,
        totalReferralCount: eventData.totalReferralCount,
        totalReferralAmountEarned: eventData.totalAmount,
        totalReferralCoinEarned: eventData.totalNovioCoin,
        step: MixPanelEventsEnum.MONTHLY_REFERRAL_PAYMENT_DISBURSED,
      });

      await ReferralRewardTransaction.query()
        .where(ReferralRewardTransaction.columnName('referrerId'), eventData.referrer_id)
        .andWhere(ReferralRewardTransaction.columnName('recipientType'), ReferEarnRecipientEnum.REFERRER)
        .andWhere(ReferralRewardTransaction.columnName('amountProcessed'), true)
        .andWhere(ReferralRewardTransaction.columnName('novioCoinProcessed'), true)
        .andWhere(ReferralRewardTransaction.columnName('status'), 'SUCCESS')
        .andWhere(ReferralRewardTransaction.columnName('eventProcessed'), false)
        .update({
          eventProcessed: true,
          processedAt: DateTime.now(),
        });
    }
  }

  public async sentRefereeEvent(eventData: TransactionDataType): Promise<void> {
    if (eventData.referee_id) {
      await CleverTapQueue.send({
        customerId: eventData.referee_id,
        totalRefereeAmountEarned: eventData.totalAmount,
        totalRefereeCoinEarned: eventData.totalNovioCoin,
        step: CleverTapEventEnum.MONTHLY_REFEREE_PAYMENT_DISBURSED,
      });

      await MixPanelQueue.send({
        customerId: eventData.referee_id,
        totalRefereeAmountEarned: eventData.totalAmount,
        totalRefereeCoinEarned: eventData.totalNovioCoin,
        step: MixPanelEventsEnum.MONTHLY_REFEREE_PAYMENT_DISBURSED,
      });

      await ReferralRewardTransaction.query()
        .where(ReferralRewardTransaction.columnName('refereeId'), eventData.referee_id)
        .andWhere(ReferralRewardTransaction.columnName('recipientType'), ReferEarnRecipientEnum.REFEREE)
        .andWhere(ReferralRewardTransaction.columnName('amountProcessed'), true)
        .andWhere(ReferralRewardTransaction.columnName('novioCoinProcessed'), true)
        .andWhere(ReferralRewardTransaction.columnName('status'), 'SUCCESS')
        .andWhere(ReferralRewardTransaction.columnName('eventProcessed'), false)
        .update({
          eventProcessed: true,
          processedAt: DateTime.now(),
        });
    }
  }
}
