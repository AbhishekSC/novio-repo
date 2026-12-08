import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import CleverTapService from 'App/Services/CleverTapService';
import CustomerSpenseService, { CustomerGenerateTokenResponseType } from 'App/Services/CustomerSpenseService';
import Utils from 'App/Utils/Utils';
import GenerateSpenseTokenRequestValidator from 'App/Validators/Requests/GenerateSpenseTokenRequestValidator';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import { SpenseWebhookBodyType } from 'Contracts/types/Spense';

export default class SpenseController {
  @RequestValidator(GenerateSpenseTokenRequestValidator)
  public async generateToken({ request, auth }: HttpContextContract): Promise<CustomerGenerateTokenResponseType> {
    const { termsAndCondition, email, moduleType, emailSource, fdAmount } = request.all();
    const rawIp = request.ip();
    const ip = Utils.getIpAddress(rawIp);
    return CustomerSpenseService.generateTokenV1(
      auth.user as Mobile,
      {
        termsAndCondition,
        email,
        moduleType,
        emailSource,
        fdAmount,
      },
      ip,
    );
  }

  public async spenseCustomerJourneyWebhook({ request }: HttpContextContract): Promise<{ success: boolean }> {
    const webhookResponse = request.all();
    return CustomerSpenseService.spenseCustomerJourneyWebhook(webhookResponse as SpenseWebhookBodyType);
  }

  public async getSbmApplicationStatus({ request, auth }: HttpContextContract): Promise<void | unknown> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    return CustomerSpenseService.getSbmApplicationStatus(auth.user as Mobile, simBindingSignature);
  }

  public async storeSbmCallback({ request }: HttpContextContract): Promise<{ success: boolean }> {
    return CleverTapService.storeSbmCallback(request.all());
  }
}
