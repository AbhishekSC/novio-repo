import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import NovioCardMaster from 'App/Models/NovioCardMaster';

export default class CreateNovioCardMasters extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(NovioCardMaster.table, (table) => {
      table.string(NovioCardMaster.columnName('id')).primary();
      table.string(NovioCardMaster.columnName('lenderId'), 50).notNullable().index();
      table.string(NovioCardMaster.columnName('lenderProductId'), 110).notNullable().index();
      table.string(NovioCardMaster.columnName('name')).notNullable();
      table.string(NovioCardMaster.columnName('shortName')).nullable();
      table.string(NovioCardMaster.columnName('title')).notNullable();
      table.string(NovioCardMaster.columnName('subTitle')).notNullable();
      table.string(NovioCardMaster.columnName('cardImage')).notNullable();
      table.integer(NovioCardMaster.columnName('fdAmount')).nullable();
      table.boolean(NovioCardMaster.columnName('isSecured')).notNullable().defaultTo(true);
      table.jsonb(NovioCardMaster.columnName('benefits')).notNullable();
      table.integer(NovioCardMaster.columnName('order')).notNullable().defaultTo(0).index();
      table.boolean(NovioCardMaster.columnName('isActive')).notNullable().defaultTo(true).index();
      table.dateTime(NovioCardMaster.columnName('createdAt')).index();
      table.dateTime(NovioCardMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(NovioCardMaster.table);
  }
}
