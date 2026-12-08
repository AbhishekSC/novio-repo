import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import DcbSpenseWebService, {
  CredilioDcbCustomerCreationDataPayload,
  DcbCheckEmailRequestPayloadType,
  DcbCheckEmailResponseType,
  DcbCustomerGenerateTokenWebResponseType,
  DcbGenerateTokenRequestPayloadType,
  DcbLeadResponseType,
} from 'App/Services/DcbSpenseWebService';
import DcbSpenseCheckEmailRequestValidator from 'App/Validators/CredilioApi/DcbSpenseCheckEmailRequestValidator';
import DcbSpenseCreateOrUpdateCustomerRequestValidator from 'App/Validators/CredilioApi/DcbSpenseCreateOrUpdateCustomerRequestValidator';
import DcbSpenseWebGenerateTokenRequestValidator from 'App/Validators/CredilioApi/DcbSpenseWebGenerateTokenRequestValidator';
import UpdateDcbCustomerLeadIdRequestValidator from 'App/Validators/Requests/UpdateDcbCustomerLeadIdRequestValidator';

export default class DcbSpenseWebController {
  @RequestValidator(DcbSpenseCheckEmailRequestValidator)
  public async checkEmail({ request }: HttpContextContract): Promise<DcbCheckEmailResponseType> {
    return DcbSpenseWebService.checkEmail(request.all() as DcbCheckEmailRequestPayloadType);
  }

  @RequestValidator(DcbSpenseWebGenerateTokenRequestValidator)
  public async generateToken({ request }: HttpContextContract): Promise<DcbCustomerGenerateTokenWebResponseType> {
    return DcbSpenseWebService.generateToken(request.all() as DcbGenerateTokenRequestPayloadType);
  }

  @RequestValidator(DcbSpenseCreateOrUpdateCustomerRequestValidator)
  public async createCustomerCheckDcbEligibilityAndCreateDcbLead({
    request,
  }: HttpContextContract): Promise<DcbLeadResponseType> {
    const data = request.all() as CredilioDcbCustomerCreationDataPayload;
    return DcbSpenseWebService.createCustomerCheckDcbEligibilityAndCreateDcbLead(data);
  }

  @RequestValidator(UpdateDcbCustomerLeadIdRequestValidator)
  public async updateDcbCustomerLeadId({
    request,
  }: HttpContextContract): Promise<{ success: boolean; message?: string }> {
    const { mobile, customerLeadId } = request.all();
    return DcbSpenseWebService.updateDcbCustomerLeadId(mobile, customerLeadId);
  }
}
