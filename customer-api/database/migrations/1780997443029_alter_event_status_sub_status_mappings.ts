import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import EventStatusSubStatusMapping from 'App/Models/EventStatusSubStatusMapping';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.boolean(CustomerSbmSummary.columnName('isPermanentRejected')).defaultTo(false).index();
      table.timestamp(CustomerSbmSummary.columnName('permanentRejectionDate')).nullable().index();
    });

    this.schema.alterTable(CustomerDcbSummary.table, (table) => {
      table.boolean(CustomerDcbSummary.columnName('isPermanentRejected')).defaultTo(false).index();
      table.timestamp(CustomerDcbSummary.columnName('permanentRejectionDate')).nullable().index();
    });

    this.schema.alterTable(EventStatusSubStatusMapping.table, (table) => {
      table.boolean(EventStatusSubStatusMapping.columnName('isPermanentRejected')).defaultTo(false).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerSbmSummary.table, (table) => {
      table.dropColumn(CustomerSbmSummary.columnName('isPermanentRejected'));
      table.dropColumn(CustomerSbmSummary.columnName('permanentRejectionDate'));
    });

    this.schema.alterTable(CustomerDcbSummary.table, (table) => {
      table.dropColumn(CustomerDcbSummary.columnName('isPermanentRejected'));
      table.dropColumn(CustomerDcbSummary.columnName('permanentRejectionDate'));
    });

    this.schema.alterTable(EventStatusSubStatusMapping.table, (table) => {
      table.dropColumn(EventStatusSubStatusMapping.columnName('isPermanentRejected'));
    });
  }
}
