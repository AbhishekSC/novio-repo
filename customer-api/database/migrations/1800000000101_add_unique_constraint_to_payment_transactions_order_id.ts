import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentTransaction from 'App/Models/PaymentTransaction';

// order_id is already the de-facto stable, cross-service identifier for a
// payment transaction (RewardsTransaction.orderId and CustomerReward.orderId
// on reward-service's side both reference it) and was already confirmed
// unique in real data — this just makes that guarantee real at the DB level,
// matching the UNIQUE constraint RewardsTransaction.order_id already has on
// reward-service's side.
export default class AddUniqueConstraintToPaymentTransactionsOrderId extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.unique([PaymentTransaction.columnName('orderId')]);
    });
  }

  public async down(): Promise<void> {
    this.schema.alterTable(PaymentTransaction.table, (table) => {
      table.dropUnique([PaymentTransaction.columnName('orderId')]);
    });
  }
}
