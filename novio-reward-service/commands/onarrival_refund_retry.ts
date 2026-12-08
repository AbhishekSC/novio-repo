import { BaseCommand } from '@adonisjs/core/ace'

// Faithful port of customer-api's commands/OnArrivalRefundRetry.ts —
// BookingTransaction (and its refundDetails, in meta) now lives here, so a
// local query there always found 0 rows post-migration, leaving stuck cash
// refunds never retried. The actual refund queueing stays customer-api-owned
// (Payment domain) — reused via the SAME bridge
// (NovioApiClient.queuePaymentRefund -> customer-api's
// /reward-service/v1/payment/refund-request) that BookingRefundService's own
// customer-initiated refund flow (processCashRefund) already uses.
export default class OnArrivalRefundRetry extends BaseCommand {
  static commandName = 'on-arrival:refund-retry'
  static description = 'Retry pending OnArrival cash refunds using the queue-based architecture'
  static options = { startApp: true }

  async run() {
    const { default: BookingTransaction } = await import('#models/booking_transaction')
    const { BookingTransactionStatusEnum, PaymentRefundStatusEnum, PaymentGatewayEnum } = await import(
      '#contracts/enums/on_arrival'
    )
    const { default: NovioApiClient } = await import('#services/novio_api_client')
    const { DateTime } = await import('luxon')

    this.logger.info('PROCESS STARTED!!!')

    const bookingTransactions = await BookingTransaction.query()
      .where('transactionStatus', BookingTransactionStatusEnum.REFUND_INITIATED)
      .whereNotNull('transactionId')
      .preload('paymentTransaction')
      .orderBy('createdAt', 'asc')

    this.logger.info(`Found ${bookingTransactions.length} booking transactions to check for pending refunds`)

    for (const bookingTransaction of bookingTransactions) {
      try {
        const refundDetails = bookingTransaction.getRefundDetails()
        const pendingRefundIndex = refundDetails.findIndex(
          (refund) =>
            !refund.paymentRefundRequestLogId &&
            (refund.cashRefund ?? 0) > 0 &&
            refund.refundStatus !== PaymentRefundStatusEnum.SUCCESS,
        )

        if (pendingRefundIndex === -1 || !bookingTransaction.paymentTransaction || !bookingTransaction.transactionId) {
          continue
        }

        const meta = bookingTransaction.getMeta()
        const pendingRefund = refundDetails[pendingRefundIndex]
        const cashRefund = pendingRefund.cashRefund ?? 0

        const { paymentRefundRequestLogId } = await NovioApiClient.queuePaymentRefund({
          customerId: bookingTransaction.customerId,
          bookingTransactionId: bookingTransaction.id,
          transactionId: bookingTransaction.transactionId,
          refundReference:
            pendingRefund.refundReference || `RETRY_${bookingTransaction.id}_${DateTime.now().toMillis()}`,
          requestedAmount: cashRefund,
          paymentGateway: bookingTransaction.paymentTransaction.paymentGateway ?? undefined,
        })

        const isPayu = bookingTransaction.paymentTransaction.paymentGateway === PaymentGatewayEnum.PAYU

        if (isPayu) {
          refundDetails[pendingRefundIndex].paymentRefundRequestLogId = paymentRefundRequestLogId
          refundDetails[pendingRefundIndex].refundStatus = PaymentRefundStatusEnum.PENDING
          refundDetails[pendingRefundIndex].refundRequestedAt = DateTime.now().toISO()
        } else {
          refundDetails[pendingRefundIndex].airpayRefundRequestLogId = paymentRefundRequestLogId
          refundDetails[pendingRefundIndex].airpayRefundStatus = PaymentRefundStatusEnum.PENDING
          refundDetails[pendingRefundIndex].airpayRefundRequestedAt = DateTime.now().toISO()
        }
        refundDetails[pendingRefundIndex].internalRefundLogId = `REFUND_LOG_${paymentRefundRequestLogId}`

        bookingTransaction.meta = { ...meta, refundDetails }
        await bookingTransaction.save()

        this.logger.info(`Refund queued for booking ${bookingTransaction.id}, log ID: ${paymentRefundRequestLogId}`)
      } catch (error) {
        this.logger.error(
          `Error processing booking ${bookingTransaction.id}: ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    }

    this.logger.info('PROCESS STOPPED!!!')
  }
}
