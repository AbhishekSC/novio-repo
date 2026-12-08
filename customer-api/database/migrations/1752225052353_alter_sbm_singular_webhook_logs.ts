import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SbmSingularAttributionHistory from 'App/Models/SbmSingularAttributionHistory';
import SbmSingularWebhookLog from 'App/Models/SbmSingularWebhookLog';

export default class AlterSbmSingularWebhookLog extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_idfv_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'idfv'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_asid_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'asid'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_aifa_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'aifa'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_sdid_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'sdid'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_user_id_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'user_id'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_network_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'network'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_campaign_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'campaign'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_utm_campaign_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'utm_campaign'))`,
    );

    await this.raw(
      `CREATE INDEX ${SbmSingularWebhookLog.table}_payload_event_name_index ON ${SbmSingularWebhookLog.table} ((payload ->> 'event_name'))`,
    );

    await this.raw(
      `ALTER TABLE ${SbmSingularAttributionHistory.table} ADD COLUMN ${SbmSingularAttributionHistory.columnName(
        'source',
      )} VARCHAR(20) DEFAULT 'SINGULAR'`,
    );
  }

  public async down(): Promise<void> {
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_idfv_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_asid_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_aifa_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_sdid_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_user_id_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_network_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_campaign_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_utm_campaign_index`);
    await this.raw(`DROP INDEX ${SbmSingularWebhookLog.table}_payload_event_name_index`);
    await this.raw(
      `ALTER TABLE ${SbmSingularAttributionHistory.table} DROP COLUMN ${SbmSingularAttributionHistory.columnName(
        'source',
      )}`,
    );
  }
}
