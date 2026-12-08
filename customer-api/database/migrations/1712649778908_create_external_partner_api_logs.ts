import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ExternalPartnerApiLog from 'App/Models/ExternalPartnerApiLog';

export default class ExternalPartnerApiLogs extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(ExternalPartnerApiLog.table, (table) => {
      table.bigInteger(ExternalPartnerApiLog.columnName('id')).primary();
      table.string(ExternalPartnerApiLog.columnName('partnerName')).notNullable().index();
      table.string(ExternalPartnerApiLog.columnName('apiName')).notNullable().index();
      table.string(ExternalPartnerApiLog.columnName('benefitGroupId')).index();
      table.string(ExternalPartnerApiLog.columnName('brandCode')).index();
      table.string(ExternalPartnerApiLog.columnName('offerCode')).index();
      table.string(ExternalPartnerApiLog.columnName('outletCode')).index();
      table.string(ExternalPartnerApiLog.columnName('customerCode')).index();
      table.jsonb(ExternalPartnerApiLog.columnName('error')).index();
      table.jsonb(ExternalPartnerApiLog.columnName('currentResponse')).index();
      table.jsonb(ExternalPartnerApiLog.columnName('previousResponse')).index();
      table.timestamp(ExternalPartnerApiLog.columnName('createdAt'));
      table.timestamp(ExternalPartnerApiLog.columnName('updatedAt'));
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(ExternalPartnerApiLog.table);
  }
}
