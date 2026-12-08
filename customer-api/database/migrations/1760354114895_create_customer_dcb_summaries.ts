import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';

export default class CreateCustomerDcbSummary extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerDcbSummary.table, (table) => {
      table.bigInteger(CustomerDcbSummary.columnName('id')).primary();
      table.bigInteger(CustomerDcbSummary.columnName('customerId')).index().notNullable();
      table.integer(CustomerDcbSummary.columnName('creditLimit'));
      table.string(CustomerDcbSummary.columnName('maritalStatus'));
      table.string(CustomerDcbSummary.columnName('referer'));
      table.string(CustomerDcbSummary.columnName('utmSource'));
      table.string(CustomerDcbSummary.columnName('utmCampaign'));
      table.integer(CustomerDcbSummary.columnName('age'));
      table.string(CustomerDcbSummary.columnName('gender')).index();
      table.string(CustomerDcbSummary.columnName('permanentAddress'), 1000);
      table.string(CustomerDcbSummary.columnName('presentAddress'), 1000);
      table.integer(CustomerDcbSummary.columnName('pincode')).index();
      table.date(CustomerDcbSummary.columnName('cardIssuedDate')).index();
      table.boolean(CustomerDcbSummary.columnName('virtualCardActivated')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('physicalCardEligible')).defaultTo(false).index();
      table.date(CustomerDcbSummary.columnName('dispatchDate')).index();
      table.string(CustomerDcbSummary.columnName('awb')).index();
      table.boolean(CustomerDcbSummary.columnName('physicalCardActivated')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('cardClosed')).defaultTo(false).index();
      table.date(CustomerDcbSummary.columnName('cardClosedDate')).index();
      table.boolean(CustomerDcbSummary.columnName('cardBlocked')).defaultTo(false).index();
      table.date(CustomerDcbSummary.columnName('statementGeneratedDate')).index();
      table.boolean(CustomerDcbSummary.columnName('billPaid')).defaultTo(false).index();
      table.string(CustomerDcbSummary.columnName('paymentDueStatus')).index();
      table.float(CustomerDcbSummary.columnName('paymentDueAmount'));
      table.integer(CustomerDcbSummary.columnName('cardUtilization'));
      table.integer(CustomerDcbSummary.columnName('dpd'));
      table.boolean(CustomerDcbSummary.columnName('hasDpd'));
      table.date(CustomerDcbSummary.columnName('statusChangeDate')).index();
      table.boolean(CustomerDcbSummary.columnName('billingCycleChanged')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('transactionsEnabled')).defaultTo(false).index();
      table.integer(CustomerDcbSummary.columnName('numberOfTransactions'));
      table.float(CustomerDcbSummary.columnName('totalTransactionAmount'));
      table.float(CustomerDcbSummary.columnName('atmTransactionAmount'));
      table.float(CustomerDcbSummary.columnName('onlineTransactionAmount'));
      table.boolean(CustomerDcbSummary.columnName('domesticAtmEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('domesticPosEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('domesticOnlineEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('domesticContactlessEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('internationalAtmEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('internationalPosEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('internationalOnlineEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('internationalContactlessEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('internationalEnabled')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('dynamicCurrencyConversion')).defaultTo(false).index();
      table.boolean(CustomerDcbSummary.columnName('topUpsDone')).defaultTo(false).index();
      table.integer(CustomerDcbSummary.columnName('totalTopUps'));
      table.date(CustomerDcbSummary.columnName('fdSuccessDate')).index();
      table.date(CustomerDcbSummary.columnName('fdRefundDate')).index();
      table.date(CustomerDcbSummary.columnName('fdCreatedDate')).index();
      table.date(CustomerDcbSummary.columnName('kycInitiatedDate')).index();
      table.date(CustomerDcbSummary.columnName('kycCompletedDate')).index();
      table.integer(CustomerDcbSummary.columnName('vkycAttempt'));
      table.integer(CustomerDcbSummary.columnName('refundCount'));
      table.float(CustomerDcbSummary.columnName('threshold')).index();
      table.float(CustomerDcbSummary.columnName('totalUtilized')).index();
      table.float(CustomerDcbSummary.columnName('totalUtilization')).index();
      table.float(CustomerDcbSummary.columnName('availableLimit')).index();

      table.dateTime(CustomerDcbSummary.columnName('createdAt')).index();
      table.dateTime(CustomerDcbSummary.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerDcbSummary.table);
  }
}
