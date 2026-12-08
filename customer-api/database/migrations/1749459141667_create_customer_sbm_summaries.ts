import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

export default class CreateCustomerSbmSummary extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CustomerSbmSummary.table, (table) => {
      table.bigInteger(CustomerSbmSummary.columnName('id')).primary();
      table.bigInteger(CustomerSbmSummary.columnName('customerId')).index().notNullable();
      table.integer(CustomerSbmSummary.columnName('creditLimit'));
      table.string(CustomerSbmSummary.columnName('maritalStatus'));
      table.string(CustomerSbmSummary.columnName('referer'));
      table.string(CustomerSbmSummary.columnName('utmSource'));
      table.string(CustomerSbmSummary.columnName('utmCampaign'));
      table.integer(CustomerSbmSummary.columnName('age'));
      table.string(CustomerSbmSummary.columnName('gender')).index();
      table.string(CustomerSbmSummary.columnName('permanentAddress'), 1000);
      table.string(CustomerSbmSummary.columnName('presentAddress'), 1000);
      table.integer(CustomerSbmSummary.columnName('pincode')).index();
      table.date(CustomerSbmSummary.columnName('cardIssuedDate')).index();
      table.boolean(CustomerSbmSummary.columnName('virtualCardActivated')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('physicalCardEligible')).defaultTo(false).index();
      table.date(CustomerSbmSummary.columnName('dispatchDate')).index();
      table.string(CustomerSbmSummary.columnName('awb')).index();
      table.boolean(CustomerSbmSummary.columnName('physicalCardActivated')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('cardClosed')).defaultTo(false).index();
      table.date(CustomerSbmSummary.columnName('cardClosedDate')).index();
      table.boolean(CustomerSbmSummary.columnName('cardBlocked')).defaultTo(false).index();
      table.date(CustomerSbmSummary.columnName('statementGeneratedDate')).index();
      table.boolean(CustomerSbmSummary.columnName('billPaid')).defaultTo(false).index();
      table.string(CustomerSbmSummary.columnName('paymentDueStatus')).index();
      table.float(CustomerSbmSummary.columnName('paymentDueAmount'));
      table.integer(CustomerSbmSummary.columnName('cardUtilization'));
      table.integer(CustomerSbmSummary.columnName('dpd'));
      table.date(CustomerSbmSummary.columnName('statusChangeDate')).index();
      table.boolean(CustomerSbmSummary.columnName('billingCycleChanged')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('transactionsEnabled')).defaultTo(false).index();
      table.integer(CustomerSbmSummary.columnName('numberOfTransactions'));
      table.float(CustomerSbmSummary.columnName('totalTransactionAmount'));
      table.float(CustomerSbmSummary.columnName('atmTransactionAmount'));
      table.float(CustomerSbmSummary.columnName('onlineTransactionAmount'));
      table.boolean(CustomerSbmSummary.columnName('domesticAtmEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('domesticPosEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('domesticOnlineEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('domesticContactlessEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('internationalAtmEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('internationalPosEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('internationalOnlineEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('internationalContactlessEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('internationalEnabled')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('dynamicCurrencyConversion')).defaultTo(false).index();
      table.boolean(CustomerSbmSummary.columnName('topUpsDone')).defaultTo(false).index();
      table.integer(CustomerSbmSummary.columnName('totalTopUps'));
      table.integer('total_reward_coins_earned');
      table.integer('promotional_reward_coins');
      table.integer('sbm_reward_coins');
      table.integer('total_used_reward_coins');
      table.date(CustomerSbmSummary.columnName('fdSuccessDate')).index();
      table.date(CustomerSbmSummary.columnName('fdRefundDate')).index();
      table.date(CustomerSbmSummary.columnName('fdCreatedDate')).index();
      table.date(CustomerSbmSummary.columnName('kycInitiatedDate')).index();
      table.date(CustomerSbmSummary.columnName('kycCompletedDate')).index();
      table.integer(CustomerSbmSummary.columnName('vkycAttempt'));
      table.integer(CustomerSbmSummary.columnName('refundCount'));

      table.dateTime(CustomerSbmSummary.columnName('createdAt')).index();
      table.dateTime(CustomerSbmSummary.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CustomerSbmSummary.table);
  }
}
