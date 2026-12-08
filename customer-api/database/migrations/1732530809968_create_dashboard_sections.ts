import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DashboardSection from 'App/Models/DashboardSection';

export default class CreateDashboardSectionTable extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(DashboardSection.table, (table) => {
      table.bigInteger(DashboardSection.columnName('id')).primary();
      table.string(DashboardSection.columnName('section')).notNullable();
      table.string(DashboardSection.columnName('backgroundImage'));
      table.string(DashboardSection.columnName('backgroundColor'));
      table.jsonb(DashboardSection.columnName('heading'));
      table.jsonb(DashboardSection.columnName('subHeading'));
      table.boolean(DashboardSection.columnName('isActive'));
      table.integer(DashboardSection.columnName('order')).notNullable().index();
      table.jsonb(DashboardSection.columnName('meta'));

      table.dateTime(DashboardSection.columnName('createdAt')).index();
      table.dateTime(DashboardSection.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(DashboardSection.table);
  }
}
