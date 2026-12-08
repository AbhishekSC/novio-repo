import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import EquenceWebhookService from 'App/Services/EquenceWebhookService';
import { EquenceSimBindingCallbackApiResponseType } from 'Contracts/types/Equence';

export default class EquenceController {
  public async callback({ request }: HttpContextContract): Promise<{ success: boolean; message?: string }> {
    const webhookResponse = request.all();
    return EquenceWebhookService.callback(webhookResponse as EquenceSimBindingCallbackApiResponseType);
  }
}
