import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankStatusActionMapping from 'App/Models/YesBankStatusActionMapping';

export default class CreateYesBankStatusActionMappings extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(YesBankStatusActionMapping.table, (table) => {
      table.bigInteger(YesBankStatusActionMapping.columnName('id')).primary();
      table.string(YesBankStatusActionMapping.columnName('status'), 100).index();
      table.string(YesBankStatusActionMapping.columnName('subStatus'), 100).index();
      table.integer(YesBankStatusActionMapping.columnName('step'));
      table.jsonb(YesBankStatusActionMapping.columnName('header'));
      table.jsonb(YesBankStatusActionMapping.columnName('subHeader'));
      table.jsonb(YesBankStatusActionMapping.columnName('bullets'));
      table.string(YesBankStatusActionMapping.columnName('primaryActionText'), 30);
      table.text(YesBankStatusActionMapping.columnName('infoText'));
      table.dateTime(YesBankStatusActionMapping.columnName('createdAt')).index();
      table.dateTime(YesBankStatusActionMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(YesBankStatusActionMapping.table);
  }
}
