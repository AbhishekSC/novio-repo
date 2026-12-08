import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import AirpayService from 'App/Services/PaymentGateway/AirpayService';

export default class AirpayController {
  public async valuePackTransactionCallback({ request }: HttpContextContract): Promise<void> {
    const webhookResponse = request.all();
    return AirpayService.valuePackTransactionCallback(webhookResponse);
  }
}
