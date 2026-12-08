import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Customer from 'App/Models/Customer';

// Bridge for novio-reward-service's getPaymentStatus — the original
// BookingsPaymentService.getPaymentStatus used bookingTransaction.customer.code
// directly; this restores that exact lookup (customerId -> code) instead of
// the CustomerCardTierCache.novioCode best-effort fallback used previously.
export default class RewardServiceCustomerCodeController {
  public async show({ params, response }: HttpContextContract): Promise<void> {
    const customer = await Customer.find(Number(params.id));
    if (!customer) {
      response.status(404).send({ message: 'Customer not found' });
      return;
    }
    response.status(200).send({ customerId: customer.id, code: customer.code });
  }
}
