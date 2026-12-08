import { BaseCommand } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import IdempotencyKey from 'App/Models/IdempotencyKey';
import { CountType } from 'Contracts/types/Core';

export default class CleanupIdempotencyKeys extends BaseCommand {
  public static commandName = 'cleanup:idempotency-keys';

  public static description = 'Cleanup expired idempotency keys older than 7 days';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    try {
      const expiryDate = DateTime.now().minus({ days: 7 }).toUTC();

      // Count expired keys first
      const [{ count: expiredCount }] = await IdempotencyKey.query()
        .pojo<CountType>()
        .count('*')
        .where('expires_at', '<', expiryDate.toSQL());

      this.logger.info(`Found ${expiredCount} expired idempotency keys to delete`);

      if (expiredCount > 0) {
        // Delete expired keys
        await IdempotencyKey.query().where('expires_at', '<', expiryDate.toSQL()).delete();

        this.logger.success(`Successfully deleted ${expiredCount} expired idempotency keys`);
      } else {
        this.logger.info('No expired idempotency keys found');
      }

      // Log stats about remaining keys
      const [{ count: remainingCount }] = await IdempotencyKey.query().pojo<CountType>().count('*');

      this.logger.info(`Remaining idempotency keys: ${remainingCount}`);
    } catch (error) {
      this.logger.error(`Cleanup process failed: ${error.message}`);
      throw error;
    }

    this.logger.info('PROCESS STOPPED!!!');
  }
}
