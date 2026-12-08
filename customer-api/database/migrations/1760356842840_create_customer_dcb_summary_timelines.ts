import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbSummaryTimeline from 'App/Models/CustomerDcbSummaryTimeline';

export default class CreateCustomerDcbSummaryTimeline extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDcbSummaryTimeline.table, (table) => {
      table.bigInteger(CustomerDcbSummaryTimeline.columnName('id')).primary();
      table.bigInteger(CustomerDcbSummaryTimeline.columnName('customerId')).notNullable().index();
      table.string(CustomerDcbSummaryTimeline.columnName('event')).notNullable().index();
      table.string(CustomerDcbSummaryTimeline.columnName('type')).notNullable().index();
      table.jsonb(CustomerDcbSummaryTimeline.columnName('eventData'));
      table.bigInteger(CustomerDcbSummaryTimeline.columnName('dcbTimelineId')).index();

      table.dateTime(CustomerDcbSummaryTimeline.columnName('createdAt')).index();
      table.dateTime(CustomerDcbSummaryTimeline.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDcbSummaryTimeline.table);
  }
}
