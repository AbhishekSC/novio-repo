import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import CustomerDevice from 'App/Models/CustomerDevice';

// Bridge for novio-reward-service's getPaymentStatus — the original
// BookingsPaymentService.getPaymentStatus looked up the customer's current
// registered device live (not just what was frozen into the booking's own
// meta at creation time); this restores that live lookup for the migrated
// version.
export default class RewardServiceCustomerDeviceController {
  public async show({ params, response }: HttpContextContract): Promise<void> {
    const customerId = Number(params.id);
    const customerDevice = await CustomerDevice.findBy('customerId', customerId);

    response.status(200).send({
      deviceId: customerDevice?.deviceId ?? null,
      ipAddress: customerDevice?.deviceInfo?.ip ?? null,
    });
  }
}
