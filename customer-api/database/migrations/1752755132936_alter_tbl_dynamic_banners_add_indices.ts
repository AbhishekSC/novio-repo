import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DynamicBanner from 'App/Models/DynamicBanner';

export default class AlterDynamicBannerAddIndex extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DynamicBanner.table, (table) => {
      table.index(DynamicBanner.columnName('type'));
      table.index(DynamicBanner.columnName('isActive'));
      table.index(DynamicBanner.columnName('order'));
      table.index(DynamicBanner.columnName('startDate'));
      table.index(DynamicBanner.columnName('endDate'));
      table.index(DynamicBanner.columnName('createdAt'));
      table.index(DynamicBanner.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DynamicBanner.table, (table) => {
      table.dropIndex(DynamicBanner.columnName('type'));
      table.dropIndex(DynamicBanner.columnName('isActive'));
      table.dropIndex(DynamicBanner.columnName('order'));
      table.dropIndex(DynamicBanner.columnName('startDate'));
      table.dropIndex(DynamicBanner.columnName('endDate'));
      table.dropIndex(DynamicBanner.columnName('createdAt'));
      table.dropIndex(DynamicBanner.columnName('updatedAt'));
    });
  }
}
