import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummaryTimeline from 'App/Models/CustomerSbmSummaryTimeline';

export default class CreateCustomerSbmSummaryTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSbmSummaryTimeline.table, (table) => {
      table.bigInteger(CustomerSbmSummaryTimeline.columnName('id')).primary();
      table.bigInteger(CustomerSbmSummaryTimeline.columnName('customerId')).notNullable().index();
      table.string(CustomerSbmSummaryTimeline.columnName('event')).notNullable().index();
      table.string(CustomerSbmSummaryTimeline.columnName('type')).notNullable().index();
      table.jsonb(CustomerSbmSummaryTimeline.columnName('eventData'));
      table.bigInteger('spense_webhook_log_id').index();

      table.dateTime(CustomerSbmSummaryTimeline.columnName('createdAt')).index();
      table.dateTime(CustomerSbmSummaryTimeline.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSbmSummaryTimeline.table);
  }
}
