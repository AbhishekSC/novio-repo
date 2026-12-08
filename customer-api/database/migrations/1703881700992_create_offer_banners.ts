import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import OfferBanner from 'App/Models/OfferBanner';

export default class CreateOfferBanner extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(OfferBanner.table, (table) => {
      table.bigInteger(OfferBanner.columnName('id')).primary();
      table.string(OfferBanner.columnName('image')).notNullable();
      table.string(OfferBanner.columnName('type')).notNullable();
      table.string(OfferBanner.columnName('screen')).notNullable().index();
      table.string(OfferBanner.columnName('target')).index();
      table.string(OfferBanner.columnName('targetUrl'));
      table.boolean(OfferBanner.columnName('isActive')).defaultTo(true);
      table.dateTime(OfferBanner.columnName('startDate')).index();
      table.dateTime(OfferBanner.columnName('endDate')).index();
      table.boolean(OfferBanner.columnName('clearCache')).notNullable();
      table.integer(OfferBanner.columnName('order')).notNullable();
      table.jsonb(OfferBanner.columnName('meta'));
      table.dateTime(OfferBanner.columnName('createdAt')).index();
      table.dateTime(OfferBanner.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(OfferBanner.table);
  }
}
