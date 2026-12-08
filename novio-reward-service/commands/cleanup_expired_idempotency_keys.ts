import { BaseCommand } from '@adonisjs/core/ace';

export default class CleanupExpiredIdempotencyKeys extends BaseCommand {
  static commandName = 'cleanup:idempotency-keys';

  static description = 'Delete expired idempotency keys to prevent unbounded table growth';

  static options = { startApp: true };

  async run(): Promise<void> {
    const { default: db } = await import('@adonisjs/lucid/services/db');

    const result = await db.from('tbl_idempotency_keys').where('expires_at', '<', db.raw('NOW()')).delete();

    this.logger.success(`Deleted ${result} expired idempotency keys`);
  }
}
