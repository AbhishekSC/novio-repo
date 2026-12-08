import fs from 'fs';
import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import RewardsService from 'App/Services/RewardsService';
import NovioScoreTransactionService from 'App/Services/NovioScoreTransactionService';
import BookingRefundService from 'App/Services/OnArrival/BookingRefundService';
import Utils from 'App/Utils/Utils';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';

export default class PaymentInitiateManualRefund extends BaseCommand {
  public static commandName = 'payment:initiate-manual-refund';

  public static description =
    'Manually initiate a refund for payment transactions that need one-off handling - most commonly a ' +
    'transaction already marked FAILED for which the gateway later confirmed Success via a delayed/duplicate ' +
    "webhook. Dispatches to the correct refund flow based on the transaction's productType " +
    '(REWARD, NOVIO_SCORE, FLIGHT_BOOKING). Accepts a single --transactionId or a --file of newline-separated ' +
    'transaction ids.';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.number({ description: 'Single payment transaction id to refund' })
  public transactionId: number;

  @flags.string({ description: 'Path to a file with one transaction id per line' })
  public file: string;

  @flags.boolean({ description: 'Validate and log the planned refunds without initiating any' })
  public dryRun: boolean;

  @flags.string({ description: 'Reason to record against the refund, for later identification' })
  public refundReason: string;

  public async run(): Promise<void> {
    if (!this.transactionId && !this.file) {
      this.logger.error('Either --transactionId or --file is required');
      process.exitCode = 1;
      return;
    }

    if (this.transactionId && this.file) {
      this.logger.error('Pass either --transactionId or --file, not both');
      process.exitCode = 1;
      return;
    }

    let transactionIds: number[];

    try {
      transactionIds = this.file ? this.readTransactionIds(this.file) : [this.transactionId];
    } catch (error) {
      this.logger.error(Utils.getErrorDetails(error));
      process.exitCode = 1;
      return;
    }

    this.logger.info(
      `PROCESS STARTED - ${transactionIds.length} transaction(s) to process${this.dryRun ? ' (dry run)' : ''}`,
    );

    let successCount = 0;
    let skippedCount = 0;
    let failureCount = 0;

    for (const id of transactionIds) {
      try {
        const paymentTransaction = await PaymentTransaction.find(id);

        if (!paymentTransaction) {
          failureCount++;
          this.logger.error(`Transaction ${id}: not found`);
          continue;
        }

        if (paymentTransaction.isRefunded) {
          skippedCount++;
          this.logger.warning(`Transaction ${id}: already refunded, skipping`);
          continue;
        }

        if (this.dryRun) {
          this.logger.info(
            `[dry-run] Would refund transaction ${id} (productType: ${paymentTransaction.productType}, customerId: ${paymentTransaction.customerId})`,
          );
          successCount++;
          continue;
        }

        await this.refundByProductType(paymentTransaction);

        successCount++;
        this.logger.info(`Transaction ${id}: refund initiated (productType: ${paymentTransaction.productType})`);
      } catch (error) {
        failureCount++;
        this.logger.error(`Transaction ${id}: failed - ${Utils.getErrorDetails(error)}`);
      }
    }

    this.logger.info(`Successful: ${successCount}`);
    this.logger.info(`Skipped (already refunded): ${skippedCount}`);
    this.logger.info(`Failed: ${failureCount}`);
    this.logger.info('PROCESS STOPPED');
  }

  private async refundByProductType(paymentTransaction: PaymentTransaction): Promise<void> {
    const refundReason = this.refundReason || 'Manually refunded via payment:initiate-manual-refund';

    switch (paymentTransaction.productType) {
      case AirpayTransactionProductTypeEnum.REWARD:
        await RewardsService.initiateRewardsTransactionRefund({
          customerId: paymentTransaction.customerId,
          transactionId: paymentTransaction.id,
          refundReason,
        });
        return;
      case AirpayTransactionProductTypeEnum.NOVIO_SCORE:
        await NovioScoreTransactionService.initiateNovioScoreTransactionRefund({
          customerId: paymentTransaction.customerId,
          transactionId: paymentTransaction.id,
          refundReason,
        });
        return;
      case AirpayTransactionProductTypeEnum.FLIGHT_BOOKING:
        await BookingRefundService.initiateFlightBookingTransactionRefund({
          customerId: paymentTransaction.customerId,
          transactionId: paymentTransaction.id,
          refundReason,
        });
        return;
      default:
        throw new Error(`No manual refund handling implemented for productType: ${paymentTransaction.productType}`);
    }
  }

  private readTransactionIds(filePath: string): number[] {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    return fs
      .readFileSync(filePath, 'utf-8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => {
        const id = Number(line);

        if (!Number.isFinite(id)) {
          throw new Error(`Invalid transaction id in file: "${line}"`);
        }

        return id;
      });
  }
}
