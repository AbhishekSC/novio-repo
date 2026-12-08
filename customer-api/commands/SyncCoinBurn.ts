import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import EarnedRewardsService from 'App/Services/EarnedRewardsService';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';

export default class SyncCoinBurn extends BaseCommand {
  public static commandName = 'sync:coin-burn';

  public static description = 'Sync coin burn data';

  public static settings = { loadApp: true };

  @flags.number({ description: 'Process a single customer by ID' })
  public customerId: number;

  @flags.number({ description: 'Process a single booking transaction by ID' })
  public bookingTransactionId: number;

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS RUNNING');

    try {
      let startDate;
      let endDate;
      if (this.from) {
        startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').toUTC().startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      if (this.to) {
        endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').toUTC().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      // BookingTransaction now lives in reward-service — bridge instead of
      // the local query that silently found nothing for any post-migration
      // booking, leaving SBM coin-burn sync permanently stuck at 0 rows.
      const bookingTransactions = await RewardServiceReadClient.getBookingsPendingSbmSync({
        customerId: this.customerId,
        bookingTransactionId: this.bookingTransactionId,
        from: startDate,
        to: endDate,
      });

      const totalCount = bookingTransactions.length;
      this.logger.info(`Total Transactions to process: ${totalCount}`);

      if (!totalCount) {
        this.logger.info('No transactions found to process');
        return;
      }

      let totalProcessed = 0;
      for (const bookingTransaction of bookingTransactions) {
        const { id, customerId, rewardsTransactionId } = bookingTransaction;

        if (!rewardsTransactionId) {
          this.logger.warning(`Skipping bookingTransactionId ${id}: rewardsTransactionId is missing for coin burn sync`);
          totalProcessed++;
          this.logger.logUpdate(`Processed ${Utils.getProgressBar(totalProcessed, totalCount)}`);
          continue;
        }

        try {
          await EarnedRewardsService.updateCoinRedemption({
            customerId,
            rewardsTransactionId,
          });
        } catch (error) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          this.logger.error(`Failed for bookingTransactionId ${id}: ${Utils.collectionToString(error as any)}`);
        }
        totalProcessed++;
        this.logger.logUpdate(`Processed ${Utils.getProgressBar(totalProcessed, totalCount)}`);
      }
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.logger.error(`Error occurred while syncing coin burn data: ${Utils.collectionToString(error as any)}`);
    }
  }
}
