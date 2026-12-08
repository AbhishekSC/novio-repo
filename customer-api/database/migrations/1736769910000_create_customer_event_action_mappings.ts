import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerEventActionMapping from 'App/Models/CustomerEventActionMapping';

export default class CreateCustomerEventActionMappings extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerEventActionMapping.table, (table) => {
      table.bigIncrements(CustomerEventActionMapping.columnName('id')).primary();
      table.string(CustomerEventActionMapping.columnName('lenderId'), 30).index();
      table.bigInteger(CustomerEventActionMapping.columnName('customerId')).unique().index();
      table.string(CustomerEventActionMapping.columnName('eventName'), 100);
      table.string(CustomerEventActionMapping.columnName('eventCode'), 100);
      table.string(CustomerEventActionMapping.columnName('eventType'), 50);
      table.string(CustomerEventActionMapping.columnName('eventStatus'), 50);
      table.string(CustomerEventActionMapping.columnName('eventMessage'), 150);
      table.string(CustomerEventActionMapping.columnName('errorReason'), 100);
      table.integer(CustomerEventActionMapping.columnName('step'));
      table.jsonb(CustomerEventActionMapping.columnName('header'));
      table.jsonb(CustomerEventActionMapping.columnName('subHeader'));
      table.jsonb(CustomerEventActionMapping.columnName('bullets'));
      table.string(CustomerEventActionMapping.columnName('timer'), 20);
      table.jsonb(CustomerEventActionMapping.columnName('primaryAction'));
      table.jsonb(CustomerEventActionMapping.columnName('secondaryAction'));
      table.text(CustomerEventActionMapping.columnName('infoText'));

      table.dateTime(CustomerEventActionMapping.columnName('createdAt')).index();
      table.dateTime(CustomerEventActionMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerEventActionMapping.table);
  }
}
