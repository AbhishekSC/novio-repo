import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';

export default class AlterYesBankCustomerDetailsAddCardColumns extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.bigInteger(YesBankCustomerDetail.columnName('rupayCardApplicationReferenceNumber')).nullable();

      table.boolean(YesBankCustomerDetail.columnName('isRupayCardConsentVerified')).notNullable().defaultTo(false);
      table.dateTime(YesBankCustomerDetail.columnName('rupayCardConsentDate')).nullable();

      table.boolean(YesBankCustomerDetail.columnName('isRupayCardActivated')).notNullable().defaultTo(false);
      table.dateTime(YesBankCustomerDetail.columnName('rupayCardActivationDate')).nullable();

      table.string(YesBankCustomerDetail.columnName('rupayCardCustomerKey'), 250).nullable();
      table.string(YesBankCustomerDetail.columnName('rupayCardAccountKey'), 250).nullable();

      table.boolean(YesBankCustomerDetail.columnName('isRupayCardIssued')).notNullable().defaultTo(false);
      table.dateTime(YesBankCustomerDetail.columnName('rupayCardIssuedDate')).nullable();
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(YesBankCustomerDetail.table, (table) => {
      table.dropColumn(YesBankCustomerDetail.columnName('rupayCardApplicationReferenceNumber'));

      table.dropColumn(YesBankCustomerDetail.columnName('isRupayCardConsentVerified'));
      table.dropColumn(YesBankCustomerDetail.columnName('rupayCardConsentDate'));

      table.dropColumn(YesBankCustomerDetail.columnName('isRupayCardActivated'));
      table.dropColumn(YesBankCustomerDetail.columnName('rupayCardActivationDate'));

      table.dropColumn(YesBankCustomerDetail.columnName('rupayCardCustomerKey'));
      table.dropColumn(YesBankCustomerDetail.columnName('rupayCardAccountKey'));

      table.dropColumn(YesBankCustomerDetail.columnName('isRupayCardIssued'));
      table.dropColumn(YesBankCustomerDetail.columnName('rupayCardIssuedDate'));
    });
  }
}
