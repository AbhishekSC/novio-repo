import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BookingTransaction from '../../app/Models/BookingTransaction';
import PaymentRefundRequestLog from '../../app/Models/PaymentRefundRequestLog';
import RewardsTransactionReprocessQueueLog from '../../app/Models/RewardsTransactionReprocessQueueLog';

export default class RenameRefundDetailsJsonKeys extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`
      UPDATE ${BookingTransaction.table}
      SET meta = (meta - 'airpayAutoRefundProcessed') || jsonb_build_object('autoRefundProcessed', meta->'airpayAutoRefundProcessed')
      WHERE meta \\? 'airpayAutoRefundProcessed';
    `);

    await Database.rawQuery(`
      UPDATE ${BookingTransaction.table}
      SET meta = (meta - 'airpayAutoRefundSkippedReason') || jsonb_build_object('autoRefundSkippedReason', meta->'airpayAutoRefundSkippedReason')
      WHERE meta \\? 'airpayAutoRefundSkippedReason';
    `);

    await Database.rawQuery(`
      UPDATE ${BookingTransaction.table}
      SET meta = (meta - 'airpayTransactionId') || jsonb_build_object('transactionId', meta->'airpayTransactionId')
      WHERE meta \\? 'airpayTransactionId';
    `);

    await Database.rawQuery(`
      UPDATE ${PaymentRefundRequestLog.table}
      SET meta = (meta - 'airpayApiResponse') || jsonb_build_object('paymentGatewayApiResponse', meta->'airpayApiResponse')
      WHERE meta \\? 'airpayApiResponse';
    `);

    await Database.rawQuery(`
      UPDATE ${PaymentRefundRequestLog.table}
      SET meta = (meta - 'airpayWebhookResponse') || jsonb_build_object('paymentGatewayWebhookResponse', meta->'airpayWebhookResponse')
      WHERE meta \\? 'airpayWebhookResponse';
    `);

    await Database.rawQuery(`
      UPDATE ${RewardsTransactionReprocessQueueLog.table}
      SET meta = (meta - 'airpayTransactionStatus') || jsonb_build_object('paymentTransactionStatus', meta->'airpayTransactionStatus')
      WHERE meta \\? 'airpayTransactionStatus';
    `);

    await Database.rawQuery(`
      UPDATE ${RewardsTransactionReprocessQueueLog.table}
      SET meta = (meta - 'isAirpayAmountRefunded') || jsonb_build_object('isPaymentAmountRefunded', meta->'isAirpayAmountRefunded')
      WHERE meta \\? 'isAirpayAmountRefunded';
    `);
  }

  public async down(): Promise<void> {
    await Database.rawQuery(`
    UPDATE ${BookingTransaction.table}
    SET meta = (meta - 'autoRefundProcessed') || jsonb_build_object('airpayAutoRefundProcessed', meta->'autoRefundProcessed')
    WHERE meta \\? 'autoRefundProcessed';
  `);

    await Database.rawQuery(`
    UPDATE ${BookingTransaction.table}
    SET meta = (meta - 'autoRefundSkippedReason') || jsonb_build_object('airpayAutoRefundSkippedReason', meta->'autoRefundSkippedReason')
    WHERE meta \\? 'autoRefundSkippedReason';
  `);

    await Database.rawQuery(`
    UPDATE ${BookingTransaction.table}
    SET meta = (meta - 'transactionId') || jsonb_build_object('airpayTransactionId', meta->'transactionId')
    WHERE meta \\? 'transactionId';
  `);

    await Database.rawQuery(`
    UPDATE ${PaymentRefundRequestLog.table}
    SET meta = (meta - 'paymentGatewayApiResponse') || jsonb_build_object('airpayApiResponse', meta->'paymentGatewayApiResponse')
    WHERE meta \\? 'paymentGatewayApiResponse';
  `);

    await Database.rawQuery(`
    UPDATE ${PaymentRefundRequestLog.table}
    SET meta = (meta - 'paymentGatewayWebhookResponse') || jsonb_build_object('airpayWebhookResponse', meta->'paymentGatewayWebhookResponse')
    WHERE meta \\? 'paymentGatewayWebhookResponse';
  `);

    await Database.rawQuery(`
    UPDATE ${RewardsTransactionReprocessQueueLog.table}
    SET meta = (meta - 'paymentTransactionStatus') || jsonb_build_object('airpayTransactionStatus', meta->'paymentTransactionStatus')
    WHERE meta \\? 'paymentTransactionStatus';
  `);

    await Database.rawQuery(`
    UPDATE ${RewardsTransactionReprocessQueueLog.table}
    SET meta = (meta - 'isPaymentAmountRefunded') || jsonb_build_object('isAirpayAmountRefunded', meta->'isPaymentAmountRefunded')
    WHERE meta \\? 'isPaymentAmountRefunded';
  `);
  }
}
