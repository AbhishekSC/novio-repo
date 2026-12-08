import UpiCustomerDetail from '#models/upi_customer_detail';
import { BaseSchema } from '@adonisjs/lucid/schema';

export default class CreateUpiCustomerDetailsTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(UpiCustomerDetail.table, (table) => {
      table.string(UpiCustomerDetail.columnName('id')).primary();
      table.string(UpiCustomerDetail.columnName('novioCode')).index();
      table.bigInteger(UpiCustomerDetail.columnName('mobile'));
      table.jsonb(UpiCustomerDetail.columnName('deviceInfo'));
      table.jsonb(UpiCustomerDetail.columnName('cardSummary'));
      table.string(UpiCustomerDetail.columnName('upiStatus'));
      table.string(UpiCustomerDetail.columnName('fullName'));
      table.timestamp(UpiCustomerDetail.columnName('createdAt'), { useTz: true });
      table.timestamp(UpiCustomerDetail.columnName('updatedAt'), { useTz: true });
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(UpiCustomerDetail.table);
  }
}
