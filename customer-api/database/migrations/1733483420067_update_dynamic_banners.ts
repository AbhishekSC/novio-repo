import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import DynamicBanner from 'App/Models/DynamicBanner';

export default class UpdateDynamicBanner extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(DynamicBanner.table, (table) => {
      table.string(DynamicBanner.columnName('section')).index();
      table.string(DynamicBanner.columnName('campaignName')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(DynamicBanner.table, (table) => {
      table.dropColumn(DynamicBanner.columnName('section'));
      table.dropColumn(DynamicBanner.columnName('campaignName'));
    });
  }
}
