import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import GeneratePayuHashRequestValidator from '../../Validators/Requests/GeneratePayUHashRequestValidator';
import PayuService, { PayuGenerateHashResponse } from '../../Services/PaymentGateway/PayuService';
import { PayUWebhookPayloadType } from '../../../contracts/types/PayU';

export default class PayuController {
  public async handlePayuWebhook({ request }: HttpContextContract): Promise<void> {
    return PayuService.handlePayuWebhook(request.all());
  }

  public async handlePayuCallbackResponse({ request }: HttpContextContract): Promise<string> {
    const payuCallbackResponse = request.all();
    return PayuService.handlePayuCallbackResponse(payuCallbackResponse as PayUWebhookPayloadType);
  }

  @RequestValidator(GeneratePayuHashRequestValidator)
  public async generateHash({ request }: HttpContextContract): Promise<PayuGenerateHashResponse> {
    const { hashString, hashName } = request.only(['hashString', 'hashName']);
    return PayuService.generateHash(hashString, hashName);
  }
}
