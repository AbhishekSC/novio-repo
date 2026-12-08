import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import { CleverTapQueueOptions } from 'App/Queues/CleverTapQueue';
import { ClevertapWebhookPayloadType } from 'App/Queues/CleverTapWebhookQueue';
import CleverTapService from 'App/Services/CleverTapService';
import CleverTapButtonClickRequestValidator from 'App/Validators/Requests/CleverTapButtonClickRequestValidator';

export default class CleverTapController {
  public async addBannerCallback({ request }: HttpContextContract): Promise<{ success: boolean }> {
    const webhookResponse = request.all() as ClevertapWebhookPayloadType;
    return CleverTapService.addBannerCallback(webhookResponse);
  }

  public async complimentaryOfferCallback({ request }: HttpContextContract): Promise<{ success: boolean }> {
    const webhookResponse = request.all() as ClevertapWebhookPayloadType;
    return CleverTapService.complimentaryOfferCallback(webhookResponse);
  }

  @RequestValidator(CleverTapButtonClickRequestValidator)
  public async storeButtonClick({ auth, request }: HttpContextContract): Promise<{ success: boolean }> {
    return CleverTapService.storeButtonClick(auth.user as Mobile, request.all() as CleverTapQueueOptions);
  }
}
