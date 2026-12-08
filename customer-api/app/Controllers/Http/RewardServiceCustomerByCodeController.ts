import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Customer from 'App/Models/Customer';

// Bridge for novio-reward-service's OnArrival JWT auth (onArrivalJwtAuth
// middleware there) — the JWT's `sub` claim carries the customer's public
// code (minted by customer-api's getToken), this resolves it back to the
// numeric customerId reward-service's own booking logic keys on.
export default class RewardServiceCustomerByCodeController {
  public async show({ params, response }: HttpContextContract): Promise<void> {
    const customer = await Customer.findBy('code', params.code);
    if (!customer) {
      response.status(404).send({ message: 'Customer not found' });
      return;
    }
    response.status(200).send({ customerId: customer.id, code: customer.code });
  }
}
