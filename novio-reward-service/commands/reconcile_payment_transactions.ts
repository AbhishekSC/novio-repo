import { BaseCommand } from '@adonisjs/core/ace';
import { DateTime } from 'luxon';
import NovioApiClient from '#services/novio_api_client';
import { PaymentTransactionCacheHandler } from '../app/kafka/handlers/payment_transaction_cache_handler.js';

export default class ReconcilePaymentTransactions extends BaseCommand {
  public static commandName = 'cache:reconcile-payment-transactions';
  public static description =
    'Durable backstop for the Kafka cache-sync hook. Sweeps recent payment transactions from customer-api and upserts any missing updates locally.';
  public static options = { startApp: true };

  public async run() {
    this.logger.info('Starting payment transaction reconciliation sweep...');
    const since = DateTime.now().minus({ hours: 24 }).toISO();

    let recentTransactions;
    try {
      this.logger.info(`Fetching transactions since ${since} via HTTP...`);
      // Fallback: guaranteed HTTP pull of the real source-of-truth rows
      recentTransactions = await NovioApiClient.getRecentTransactions(since!);
    } catch (err: any) {
      this.logger.error(`Failed to fetch transactions from customer-api: ${err.message}`);
      this.exitCode = 1;
      return;
    }

    this.logger.info(`Found ${recentTransactions.length} recent transactions to reconcile.`);

    let reconciled = 0;
    let failed = 0;

    // Process uses the exact same upsert logic the Kafka consumer does!
    for (const txn of recentTransactions) {
      try {
        await new PaymentTransactionCacheHandler().process(txn);
        reconciled++;
      } catch (err: any) {
        this.logger.error(`Failed to reconcile transaction ${txn.transactionId}: ${err.message}`);
        failed++;
      }
    }

    if (failed > 0) {
      this.logger.warning(`Sweep complete: ${reconciled} reconciled, ${failed} failed.`);
      this.exitCode = 1;
    } else {
      this.logger.success(`Sweep complete: ${reconciled} transactions successfully reconciled.`);
    }
  }
}
