import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentRefundRequestLog from 'App/Models/PaymentRefundRequestLog';
import PaymentRequestResponseLog from 'App/Models/PaymentRequestResponseLog';
import PaymentStatusQueueLog from 'App/Models/PaymentStatusQueueLog';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';

export default class AddIndexInPaymentGateways extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_${PaymentTransaction.table}_payment_gateway
        ON ${PaymentTransaction.table}(${PaymentTransaction.columnName('paymentGateway')})
    `);

    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_${PaymentWebhookLog.table}_payment_gateway
        ON ${PaymentWebhookLog.table}(${PaymentWebhookLog.columnName('paymentGateway')})
    `);

    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_${PaymentRequestResponseLog.table}_payment_gateway
        ON ${PaymentRequestResponseLog.table}(${PaymentRequestResponseLog.columnName('paymentGateway')})
    `);

    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_${PaymentStatusQueueLog.table}_payment_gateway
        ON ${PaymentStatusQueueLog.table}(${PaymentStatusQueueLog.columnName('paymentGateway')})
    `);

    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_${PaymentRefundRequestLog.table}_payment_gateway
        ON ${PaymentRefundRequestLog.table}(${PaymentRefundRequestLog.columnName('paymentGateway')})
    `);
  }

  public async down(): Promise<void> {
    this.schema.raw(`DROP INDEX IF EXISTS idx_${PaymentRefundRequestLog.table}_payment_gateway`);
    this.schema.raw(`DROP INDEX IF EXISTS idx_${PaymentStatusQueueLog.table}_payment_gateway`);
    this.schema.raw(`DROP INDEX IF EXISTS idx_${PaymentRequestResponseLog.table}_payment_gateway`);
    this.schema.raw(`DROP INDEX IF EXISTS idx_${PaymentWebhookLog.table}_payment_gateway`);
    this.schema.raw(`DROP INDEX IF EXISTS idx_${PaymentTransaction.table}_payment_gateway`);
  }
}
