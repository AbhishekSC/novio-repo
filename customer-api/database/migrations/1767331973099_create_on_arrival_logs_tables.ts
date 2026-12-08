import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OnArrivalLog from 'App/Models/OnArrivalLog';

export default class CreateOnArrivalLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OnArrivalLog.table, (table) => {
      table.bigIncrements(OnArrivalLog.columnName('id')).primary();
      table.bigInteger(OnArrivalLog.columnName('customerId')).index();
      table.bigInteger(OnArrivalLog.columnName('bookingTransactionId')).index();
      table.string(OnArrivalLog.columnName('endpoint'), 255).notNullable();
      table.string(OnArrivalLog.columnName('method'), 10).notNullable();
      table.jsonb(OnArrivalLog.columnName('requestHeaders'));
      table.jsonb(OnArrivalLog.columnName('requestPayload'));
      table.jsonb(OnArrivalLog.columnName('responsePayload'));
      table.integer(OnArrivalLog.columnName('responseStatusCode'));
      table.integer(OnArrivalLog.columnName('responseTimeMs'));
      table.boolean(OnArrivalLog.columnName('error')).defaultTo(false).index();
      table.text(OnArrivalLog.columnName('errorMessage'));

      table.dateTime(OnArrivalLog.columnName('createdAt')).index();
      table.dateTime(OnArrivalLog.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OnArrivalLog.table);
  }
}
