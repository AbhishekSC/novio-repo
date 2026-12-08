import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCreditCardRequestResponseLog from 'App/Models/YesBankCreditCardRequestResponseLog';

export default class AlterYesBankCreditCardRequestResponseLogsAddMeta extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCreditCardRequestResponseLog.table, (table) => {
      table.jsonb(YesBankCreditCardRequestResponseLog.columnName('meta')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCreditCardRequestResponseLog.table, (table) => {
      table.dropColumn(YesBankCreditCardRequestResponseLog.columnName('meta'));
    });
  }
}
