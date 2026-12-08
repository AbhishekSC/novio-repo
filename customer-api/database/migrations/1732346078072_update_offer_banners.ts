import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OfferBanner from 'App/Models/OfferBanner';

export default class UpdateOfferBanner extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(OfferBanner.table, (table) => {
      table.string(OfferBanner.columnName('section')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(OfferBanner.table, (table) => {
      table.dropColumn(OfferBanner.columnName('section'));
    });
  }
}
