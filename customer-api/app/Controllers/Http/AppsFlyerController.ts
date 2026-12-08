import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import AppsFlyerService from 'App/Services/AppsFlyerService';

export default class AppsFlyerController {
  public async storeCallback({ request }: HttpContextContract): Promise<{ success: boolean }> {
    const webhookResponse = request.all();
    return AppsFlyerService.storeCallback(webhookResponse);
  }
}
