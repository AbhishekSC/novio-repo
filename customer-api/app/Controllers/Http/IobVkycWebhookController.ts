import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import IobVkycWebhookService from 'App/Services/IobVkycWebhookService';

export default class IobVkycWebhookController {
  public async generateToken({ request }: HttpContextContract): Promise<{ encryptedContent: string }> {
    const { clientId, clientSecret } = request.all();
    return IobVkycWebhookService.generateToken({ clientId, clientSecret });
  }

  public async handleWebhook({
    request,
  }: HttpContextContract): Promise<{ message: string; encryptedContent: string; success: boolean }> {
    const webhookData = request.all();
    return IobVkycWebhookService.handleWebhook(webhookData);
  }
}
