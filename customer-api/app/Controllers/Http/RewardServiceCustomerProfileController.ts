import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Customer from 'App/Models/Customer';

// Re-enabled for the OnArrival analytics-identity bridge — MixPanel/CleverTap
// dispatch on reward-service needs the same customer.code/fullName/firstName/
// lastName/mobile fields the original handleOnArrivalWebhook() read locally.
export default class RewardServiceCustomerProfileController {
  public async show({ params, response }: HttpContextContract): Promise<void> {
    const customer = await Customer.query().where({ id: Number(params.id) }).preload('mobile').first();
    if (!customer) {
      response.status(404).send({ message: 'Customer not found' });
      return;
    }
    response.status(200).send({
      code: customer.code,
      fullName: customer.fullName,
      firstName: customer.firstName,
      lastName: customer.lastName,
      mobile: customer.mobile?.mobile ? String(customer.mobile.mobile) : null,
    });
  }
}
