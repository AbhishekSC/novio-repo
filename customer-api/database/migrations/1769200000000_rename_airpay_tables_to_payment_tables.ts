import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BookingTransaction from 'App/Models/BookingTransaction';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import CustomerReward from 'App/Models/CustomerReward';
import CustomerRewardsRequestResponseLog from 'App/Models/CustomerRewardsRequestResponseLog';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import PaymentRefundRequestLog from 'App/Models/PaymentRefundRequestLog';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';
import PaymentStatusQueueLog from 'App/Models/PaymentStatusQueueLog';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';
import RewardsAssignmentQueueLog from 'App/Models/RewardsAssignmentQueueLog';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import RewardsTransactionReprocessQueueLog from 'App/Models/RewardsTransactionReprocessQueueLog';

export default class RenameAirpayTablesToPaymentTables extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.renameTable('tbl_airpay_transactions', PaymentTransaction.table);
    this.schema.renameTable('tbl_airpay_webhook_logs', PaymentWebhookLog.table);
    this.schema.renameTable('tbl_airpay_request_response_logs', PaymentRequestResponseLog.table);
    this.schema.renameTable('tbl_airpay_status_queue_logs', PaymentStatusQueueLog.table);
    this.schema.renameTable('tbl_airpay_refund_request_logs', PaymentRefundRequestLog.table);

    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.string(PaymentTransaction.columnName('paymentGateway')).nullable();
    });

    this.schema.alterTable(PaymentWebhookLog.table, (table) => {
      table.string(PaymentWebhookLog.columnName('paymentGateway')).nullable();
    });

    this.schema.alterTable(PaymentRequestResponseLog.table, (table) => {
      table.string(PaymentRequestResponseLog.columnName('paymentGateway')).nullable();
      table.renameColumn('airpay_transaction_id', PaymentRequestResponseLog.columnName('transactionId'));
    });

    this.schema.alterTable(PaymentStatusQueueLog.table, (table) => {
      table.string(PaymentStatusQueueLog.columnName('paymentGateway')).nullable();
      table.renameColumn('airpay_transaction_id', PaymentStatusQueueLog.columnName('transactionId'));
    });

    this.schema.alterTable(PaymentRefundRequestLog.table, (table) => {
      table.string(PaymentRefundRequestLog.columnName('paymentGateway')).nullable();
      table.renameColumn('airpay_transaction_id', PaymentRefundRequestLog.columnName('transactionId'));
      table.renameColumn('refund_airpay_id', PaymentRefundRequestLog.columnName('paymentGatewayRefundId'));
    });

    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.renameColumn('airpay_transaction_id', BookingTransaction.columnName('transactionId'));
    });

    this.schema.alterTable(CustomerReward.table, (table) => {
      table.renameColumn('airpay_transaction_id', CustomerReward.columnName('transactionId'));
    });

    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.renameColumn('airpay_transaction_id', RewardsTransaction.columnName('transactionId'));
    });

    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.renameColumn('airpay_transaction_id', CustomerValuePack.columnName('transactionId'));
    });

    this.schema.alterTable(CustomerNovioScorePlan.table, (table) => {
      table.renameColumn('airpay_transaction_id', CustomerNovioScorePlan.columnName('transactionId'));
    });

    this.schema.alterTable(RewardsAssignmentQueueLog.table, (table) => {
      table.renameColumn('airpay_transaction_id', RewardsAssignmentQueueLog.columnName('transactionId'));
    });

    this.schema.alterTable(CustomerRewardsRequestResponseLog.table, (table) => {
      table.renameColumn('airpay_transaction_id', CustomerRewardsRequestResponseLog.columnName('transactionId'));
    });

    this.schema.alterTable(RewardsTransactionReprocessQueueLog.table, (table) => {
      table.renameColumn('airpay_transaction_id', RewardsTransactionReprocessQueueLog.columnName('transactionId'));
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(RewardsTransactionReprocessQueueLog.table, (table) => {
      table.renameColumn(RewardsTransactionReprocessQueueLog.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(CustomerRewardsRequestResponseLog.table, (table) => {
      table.renameColumn(CustomerRewardsRequestResponseLog.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(RewardsAssignmentQueueLog.table, (table) => {
      table.renameColumn(RewardsAssignmentQueueLog.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(CustomerNovioScorePlan.table, (table) => {
      table.renameColumn(CustomerNovioScorePlan.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(CustomerValuePack.table, (table) => {
      table.renameColumn(CustomerValuePack.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(RewardsTransaction.table, (table) => {
      table.renameColumn(RewardsTransaction.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(CustomerReward.table, (table) => {
      table.renameColumn(CustomerReward.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(BookingTransaction.table, (table) => {
      table.renameColumn(BookingTransaction.columnName('transactionId'), 'airpay_transaction_id');
    });

    this.schema.alterTable(PaymentRefundRequestLog.table, (table) => {
      table.renameColumn(PaymentRefundRequestLog.columnName('transactionId'), 'airpay_transaction_id');
      table.renameColumn(PaymentRefundRequestLog.columnName('paymentGatewayRefundId'), 'refund_airpay_id');
      table.dropColumn(PaymentRefundRequestLog.columnName('paymentGateway'));
    });

    this.schema.alterTable(PaymentStatusQueueLog.table, (table) => {
      table.renameColumn(PaymentStatusQueueLog.columnName('transactionId'), 'airpay_transaction_id');
      table.dropColumn(PaymentStatusQueueLog.columnName('paymentGateway'));
    });

    this.schema.alterTable(PaymentRequestResponseLog.table, (table) => {
      table.renameColumn(PaymentRequestResponseLog.columnName('transactionId'), 'airpay_transaction_id');
      table.dropColumn(PaymentRequestResponseLog.columnName('paymentGateway'));
    });

    this.schema.alterTable(PaymentWebhookLog.table, (table) => {
      table.dropColumn(PaymentWebhookLog.columnName('paymentGateway'));
    });

    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.dropColumn(PaymentTransaction.columnName('paymentGateway'));
    });

    this.schema.renameTable(PaymentRefundRequestLog.table, 'tbl_airpay_refund_request_logs');
    this.schema.renameTable(PaymentStatusQueueLog.table, 'tbl_airpay_status_queue_logs');
    this.schema.renameTable(PaymentRequestResponseLog.table, 'tbl_airpay_request_response_logs');
    this.schema.renameTable(PaymentWebhookLog.table, 'tbl_airpay_webhook_logs');
    this.schema.renameTable(PaymentTransaction.table, 'tbl_airpay_transactions');
  }
}
