import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import VoucherAssignmentService from '#services/voucher_assignment_service';
import { type VoucherPartnerEnum } from '#contracts/enums/vouchers';
import CustomerIdentity from '#helpers/customer_identity';

// Internal-only (x-api-key) today, under the shared reward/v1/*
// namespace — one consistent prefix for every reward-service endpoint, so a
// future Kong gateway only needs one routing rule ("reward/v1/* -> this
// service") rather than per-endpoint mapping.
// status/markRefundInitiated/retryOrCreate: pieces of the assignment worker
// customer-api still needs to reach into — checking/updating a
// CustomerReward's status (the old customer-api-local "refund not allowed
// for ASSIGNED rewards" guard, now cross-service) and triggering a
// retry-or-create for stuck/reconciled transactions (the old
// RewardsTransactionReprocessQueue.voucherReAssignment() behavior).
// purchasedDetails: the "My Vouchers" screen's data, migrated here in full
// (see getPurchasedDetails on the service) since none of it depends on
// anything only customer-api owns.
export default class VoucherAssignmentsController {
  public async status({ request, response }: HttpContext): Promise<void> {
    const { customerId, transactionId } = await vine
      .compile(vine.object({ customerId: vine.number(), transactionId: vine.number() }))
      .validate({
        customerId: Number(request.qs().customerId),
        transactionId: Number(request.qs().transactionId),
      });

    const result = await VoucherAssignmentService.getAssignmentStatus(customerId, transactionId);
    response.status(200).send(result);
  }

  // Customer-facing (mobile) — customerId from the trusted header, not a
  // query param, matching the pattern every other mobile-facing route here
  // follows now.
  public async purchasedDetails(ctx: HttpContext): Promise<void> {
    const { request, params, response } = ctx;
    const customerId = await CustomerIdentity.fromRequest(ctx);
    const { transactionId } = await vine
      .compile(vine.object({ transactionId: vine.number() }))
      .validate({ transactionId: Number(params.transactionId) });
    const appVersion = (request.qs().appVersion ?? request.header('x-app-version')) as string | undefined;

    const result = await VoucherAssignmentService.getPurchasedDetails(customerId, transactionId, appVersion);
    if (!result) {
      response.status(404).send({ message: 'No reward found for this transaction' });
      return;
    }
    response.status(200).send(result);
  }

  // New — customer-facing, fully self-sufficient (no novio-api call, no live
  // gateway poll): answers from reward-service's own RewardsTransaction +
  // CustomerReward state. Looked up by orderId, same identifier mobile's
  // existing novio-api route already uses in its URL today.
  public async transactionStatus(ctx: HttpContext): Promise<void> {
    const { params, response } = ctx;
    const customerId = await CustomerIdentity.fromRequest(ctx);
    const { orderId } = await vine.compile(vine.object({ orderId: vine.string() })).validate(params);

    const result = await VoucherAssignmentService.getTransactionStatusByOrderId(customerId, orderId);
    response.status(200).send(result);
  }

  // New — customer-initiated refund. Fully owned decision logic here; the
  // one bridge call out (inside the service) is for the real Airpay/PayU
  // refund transaction, which stays novio-api's permanently.
  public async initiateRefund(ctx: HttpContext): Promise<void> {
    const { params, request, response } = ctx;
    const customerId = await CustomerIdentity.fromRequest(ctx);
    const { orderId } = await vine.compile(vine.object({ orderId: vine.string() })).validate(params);
    const { refundReason } = await vine
      .compile(vine.object({ refundReason: vine.string().optional() }))
      .validate(request.body());

    const result = await VoucherAssignmentService.initiateRefundByOrderId(customerId, orderId, refundReason);
    response.status(200).send(result);
  }

  public async markRefundInitiated({ request, response }: HttpContext): Promise<void> {
    const payload = await vine
      .compile(vine.object({ customerId: vine.number(), transactionId: vine.number() }))
      .validate(request.body());

    await VoucherAssignmentService.markRefundInitiatedStatus(payload.customerId, payload.transactionId);
    response.status(200).send({ success: true });
  }

  // Closes the gap flagged in voucher_assignment_service.ts — invoice
  // generation stayed customer-api's own domain, but it still needs to read
  // (and assign a number onto) the CustomerReward row that now lives here.
  public async getForInvoice({ params, request, response }: HttpContext): Promise<void> {
    const id = await vine.compile(vine.number()).validate(Number(params.id));
    const result = await VoucherAssignmentService.getForInvoice(id);
    if (!result) {
      response.status(404).send({ message: 'Reward not found' });
      return;
    }
    const requestedCustomerId = request.qs().customerId ? Number(request.qs().customerId) : null;
    if (requestedCustomerId && result.customerId !== requestedCustomerId) {
      response.status(403).send({ message: 'Forbidden' });
      return;
    }
    response.status(200).send(result);
  }

  public async assignInvoiceNumber({ params, request, response }: HttpContext): Promise<void> {
    const id = await vine.compile(vine.number()).validate(Number(params.id));
    const payload = await vine.compile(vine.object({ minimumNumber: vine.number() })).validate(request.body());
    const invoiceNumber = await VoucherAssignmentService.assignInvoiceNumber(id, payload.minimumNumber);
    response.status(200).send({ invoiceNumber });
  }

  public async maxInvoiceNumber({ response }: HttpContext): Promise<void> {
    const max = await VoucherAssignmentService.getMaxInvoiceNumber();
    response.status(200).send({ max });
  }

  public async setInvoiceDocumentId({ params, request, response }: HttpContext): Promise<void> {
    const id = await vine.compile(vine.number()).validate(Number(params.id));
    const payload = await vine.compile(vine.object({ documentId: vine.number() })).validate(request.body());
    await VoucherAssignmentService.setInvoiceDocumentId(id, payload.documentId);
    response.status(200).send({ success: true });
  }

  public async retryOrCreate({ request, response }: HttpContext): Promise<void> {
    const payload = await vine
      .compile(
        vine.object({
          customerId: vine.number(),
          voucherId: vine.string(),
          transactionId: vine.number(),
          voucherPartner: vine.string(),
          rewardTransactionId: vine.number().nullable(),
          customerName: vine.string().nullable(),
          mobileNumber: vine.string().nullable(),
        }),
      )
      .validate(request.body());

    const result = await VoucherAssignmentService.retryOrCreateAssignment({
      ...payload,
      voucherPartner: payload.voucherPartner as VoucherPartnerEnum,
    });
    response.status(200).send({ success: result });
  }
}
