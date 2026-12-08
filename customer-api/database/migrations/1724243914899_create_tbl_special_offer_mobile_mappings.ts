import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import SpecialOfferMobileMapping from 'App/Models/SpecialOfferMobileMapping';

export default class CreateSpecialOfferMobileMapping extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(SpecialOfferMobileMapping.table, (table) => {
      table.bigInteger(SpecialOfferMobileMapping.columnName('id')).primary();
      table.bigInteger(SpecialOfferMobileMapping.columnName('mobile')).notNullable().index();
      table.string(SpecialOfferMobileMapping.columnName('specialOfferId')).notNullable();

      table.dateTime(SpecialOfferMobileMapping.columnName('createdAt')).index();
      table.dateTime(SpecialOfferMobileMapping.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(SpecialOfferMobileMapping.table);
  }
}
