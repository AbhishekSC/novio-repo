import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import AuditLog from 'App/Models/AuditLog';

export default class CreateAuditLog extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(AuditLog.table, (table) => {
      table.bigInteger('id').primary();
      table.string('operation', 20).notNullable();
      table.string('model_name', 100).notNullable();
      table.string('model_id', 50).notNullable();
      table.bigInteger('customer_id');
      table.jsonb('before');
      table.jsonb('after');

      table.dateTime('created_at').index();
      table.dateTime('updated_at').index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(AuditLog.table);
  }
}
