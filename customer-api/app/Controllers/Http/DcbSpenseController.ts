import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import DcbSpenseService, {
  CustomerDcbGenerateTokenResponseType,
  DcbSpenseCustomerOnboardingDetailType,
} from 'App/Services/DcbSpenseService';
import DcbSpenseGenerateTokenRequestValidator from 'App/Validators/CredilioApi/DcbSpenseGenerateTokenRequestValidator';
import Mobile from 'App/Models/Mobile';
import { DcbSpenseWebhookBodyType } from 'Contracts/types/DcbSpense';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import Utils from 'App/Utils/Utils';

export default class DcbSpenseController {
  @RequestValidator(DcbSpenseGenerateTokenRequestValidator)
  public async generateToken({ request, auth }: HttpContextContract): Promise<CustomerDcbGenerateTokenResponseType> {
    const { termsAndCondition, email, moduleType, emailSource, pan, birthDate, fullName, fdAmount } = request.all();
    const rawIp = request.ip();
    const ip = Utils.getIpAddress(rawIp);
    return DcbSpenseService.generateToken(auth.user as Mobile, ip, {
      termsAndCondition,
      email,
      pan,
      birthDate,
      fullName,
      moduleType,
      emailSource,
      fdAmount,
    });
  }

  public async getDcbApplicationStatus({ auth, request }: HttpContextContract): Promise<unknown> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return DcbSpenseService.getDcbApplicationStatus(auth.user as Mobile, simBindingSignature);
  }

  public async spenseCustomerJourneyWebhook({ request }: HttpContextContract): Promise<{ success: boolean }> {
    const webhookResponse = request.all();
    return DcbSpenseService.spenseCustomerJourneyWebhook(webhookResponse as DcbSpenseWebhookBodyType);
  }

  public async spenseCustomerOnboardingDetail({
    auth,
  }: HttpContextContract): Promise<DcbSpenseCustomerOnboardingDetailType> {
    return DcbSpenseService.spenseCustomerOnboardingDetail(auth.user as Mobile);
  }
}
