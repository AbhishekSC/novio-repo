import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import { DateTime } from 'luxon';

// Payment-domain endpoint, named for the domain that owns the data
// (payment-api/v1/*) rather than for whoever currently hosts it — Payment
// is planned to move out of customer-api into its own microservice within
// ~2 months, so this stays a thin, self-contained read with no other
// customer-api internals mixed in: when that happens, this route +
// controller + the PaymentTransaction table move together, unchanged, and
// reward-service's PaymentServiceClient only needs a base-URL repoint.
export default class PaymentServiceTransactionsController {
  public async index({ request, response }: HttpContextContract): Promise<void> {
    const ids = String(request.qs().ids ?? '')
      .split(',')
      .map((id) => Number(id))
      .filter((id) => !Number.isNaN(id));

    if (!ids.length) {
      response.status(200).send({ data: [] });
      return;
    }

    const transactions = await PaymentTransaction.query().whereIn('id', ids);

    response.status(200).send({
      data: transactions.map((transaction) => ({
        transactionId: transaction.id,
        orderId: transaction.orderId,
        modeOfPayment: transaction.modeOfPayment,
        transactionStatus: transaction.transactionStatus,
      })),
    });
  }

  // Reconciliation sweep for reward-service's PaymentTransactionCache — the
  // @afterSave hook's Kafka sync is the fast path; this is the real durable
  // backstop for whatever that hook ever misses (a publish that exhausted
  // its retries, a process that died mid-sync). Same payload shape as that
  // hook sends, so reward-service's reconcile command can upsert it the
  // same way its Kafka handler does.
  public async recent({ request, response }: HttpContextContract): Promise<void> {
    const sinceParam = request.qs().since as string | undefined;
    const since = sinceParam ? DateTime.fromISO(sinceParam) : DateTime.now().minus({ hours: 24 });

    const transactions = await PaymentTransaction.query()
      .where('productType', AirpayTransactionProductTypeEnum.REWARD)
      .andWhere('updatedAt', '>=', since.toSQL() as string);

    response.status(200).send({
      data: transactions.map((transaction) => ({
        transactionId: transaction.id,
        customerId: transaction.customerId,
        orderId: transaction.orderId,
        brandName: transaction.meta?.voucher?.brandName || null,
        denomination: Number(transaction.meta?.voucher?.denomination) ?? null,
        amount: transaction.amount,
        productType: transaction.productType,
        transactionStatus: transaction.transactionStatus,
        modeOfPayment: transaction.modeOfPayment,
        isRefunded: transaction.isRefunded,
        meta: transaction.meta,
        transactionDate: transaction.createdAt?.toISO() || null,
      })),
    });
  }
}
