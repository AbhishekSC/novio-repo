import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import CustomerSimBindingService from 'App/Services/CustomerSimBindingService';
import { KaleyraSimBindingCallbackApiResponseType } from 'Contracts/types/Kaleyra';

export default class KaleyraController {
  public async callback({ request }: HttpContextContract): Promise<{ success: boolean; message?: string }> {
    const webhookResponse = request.all();
    return CustomerSimBindingService.callback(webhookResponse as KaleyraSimBindingCallbackApiResponseType);
  }
}
