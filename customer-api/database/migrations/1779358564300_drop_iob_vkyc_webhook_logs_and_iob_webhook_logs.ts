import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobVkycWebhookLog from 'App/Models/IobVkycWebhookLog';
import IobWebhookLog from 'App/Models/IobWebhookLog';

export default class DropIobVkycWebhookLogsAndIobWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`DROP TABLE IF EXISTS ${IobVkycWebhookLog.table}`);
    await Database.rawQuery(`DROP TABLE IF EXISTS ${IobWebhookLog.table}`);
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  public async down(): Promise<void> {}
}
