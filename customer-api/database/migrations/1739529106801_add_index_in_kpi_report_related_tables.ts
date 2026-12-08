import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import CustomerValuePack from 'App/Models/CustomerValuePack';

export default class AddIndexInKPIReportTables extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(CustomerTimeline.table, (table) => {
      table.string(CustomerTimeline.columnName('status')).index().alter();
    });
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.string(PaymentTransaction.columnName('transactionStatus')).index().alter();
    });
    this.schema.raw(
      `create index ${CustomerValuePack.table}_is_complementary_index ON ${CustomerValuePack.table} ((meta->'isComplementary'))`,
    );
  }

  public async down(): Promise<void> {
    this.schema.alterTable(CustomerTimeline.table, (table) => {
      table.dropIndex(CustomerTimeline.columnName('status'));
    });
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.dropIndex(PaymentTransaction.columnName('transactionStatus'));
    });
    this.schema.raw(`DROP INDEX IF EXISTS ${CustomerValuePack.table}_is_complementary_index`);
  }
}
