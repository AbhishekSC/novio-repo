import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Comment from 'App/Models/Comment';

export default class extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(Comment.table, (table) => {
      table.bigInteger(Comment.columnName('id')).primary();
      table.bigInteger(Comment.columnName('modelId')).notNullable().index();
      table.bigInteger(Comment.columnName('adminId')).notNullable().index();
      table.string(Comment.columnName('modelName'), 200).notNullable().index();
      table.string(Comment.columnName('remark'), 250).notNullable();
      table.jsonb(Comment.columnName('meta'));
      table.dateTime(Comment.columnName('createdAt')).index();
      table.dateTime(Comment.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(Comment.table);
  }
}
