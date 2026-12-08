import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpecialOffer from 'App/Models/SpecialOffer';

export default class CreateSpecialOffer extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SpecialOffer.table, (table) => {
      table.string(SpecialOffer.columnName('id')).primary();
      table.string(SpecialOffer.columnName('type')).notNullable();
      table.string(SpecialOffer.columnName('benefit')).notNullable();
      table.string(SpecialOffer.columnName('offerStatus'));
      table.boolean(SpecialOffer.columnName('isActive')).defaultTo(true);
      table.boolean(SpecialOffer.columnName('isCompleted')).defaultTo(false);
      table.dateTime(SpecialOffer.columnName('startDate')).notNullable().index();
      table.dateTime(SpecialOffer.columnName('endDate')).notNullable().index();
      table.integer(SpecialOffer.columnName('limit')).notNullable().index();
      table.integer(SpecialOffer.columnName('count')).defaultTo(0).index();
      table.jsonb(SpecialOffer.columnName('offerData'));

      table.dateTime(SpecialOffer.columnName('createdAt')).index();
      table.dateTime(SpecialOffer.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SpecialOffer.table);
  }
}
