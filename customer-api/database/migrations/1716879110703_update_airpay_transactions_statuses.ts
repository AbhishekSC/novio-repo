import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import PaymentTransaction from 'App/Models/PaymentTransaction';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';

import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';

export default class CreateAlterAirpayTransactionsStatus extends BaseSchema {
  public async up(): Promise<void> {
    await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS)
      .whereNotIn(
        PaymentTransaction.queryColumn('orderId'),
        Database.query().from(PaymentWebhookLog.table).select(Database.raw("CAST(response->>'TRANSACTIONID' AS TEXT)")),
      )
      .update({ transactionStatus: PaymentTransactionStatusEnum.PENDING });
  }

  public async down(): Promise<void> {
    await PaymentTransaction.query()
      .where(PaymentTransaction.queryColumn('transactionStatus'), PaymentTransactionStatusEnum.PENDING)
      .whereNotIn(
        PaymentTransaction.queryColumn('orderId'),
        Database.query().from(PaymentWebhookLog.table).select(Database.raw("CAST(response->>'TRANSACTIONID' AS TEXT)")),
      )
      .update({ transactionStatus: PaymentTransactionStatusEnum.TRANSACTION_IN_PROCESS });
  }
}
