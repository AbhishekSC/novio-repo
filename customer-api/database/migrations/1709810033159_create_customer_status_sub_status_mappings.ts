import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerStatusSubStatusMapping from 'App/Models/CustomerStatusSubStatusMapping';

export default class CreateCustomerStatusSubStatusMapping extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerStatusSubStatusMapping.table, (table) => {
      table.bigInteger(CustomerStatusSubStatusMapping.columnName('id')).primary();
      table.string(CustomerStatusSubStatusMapping.columnName('lenderId'), 50).index();
      table.string(CustomerStatusSubStatusMapping.columnName('productId'), 100).notNullable();
      table.string(CustomerStatusSubStatusMapping.columnName('currentValue'), 200).notNullable();
      table.string(CustomerStatusSubStatusMapping.columnName('subStatus'), 200);
      table.string(CustomerStatusSubStatusMapping.columnName('displayStatus'), 200).notNullable();
      table.string(CustomerStatusSubStatusMapping.columnName('nextValue'), 200).notNullable();
      table.string(CustomerStatusSubStatusMapping.columnName('applicationListGroup'), 50).notNullable();
      table.string(CustomerStatusSubStatusMapping.columnName('linkType'), 100);
      table.string(CustomerStatusSubStatusMapping.columnName('leadType'), 50).notNullable();
      table.boolean(CustomerStatusSubStatusMapping.columnName('isClickable')).notNullable();
      table.string(CustomerStatusSubStatusMapping.columnName('createdBy'), 50).notNullable();

      table.dateTime(CustomerStatusSubStatusMapping.columnName('createdAt')).index();
      table.dateTime(CustomerStatusSubStatusMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerStatusSubStatusMapping.table);
  }
}
