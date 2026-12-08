import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import CustomerSpenseWebService, {
  CredilioCustomerCreationDataPayload,
  CustomerGenerateTokenWebResponseType,
  CustomerOrLeadCreateResponseType,
  DedupeStatusResponseType,
  GenerateTokenRequestPayloadType,
  SbmNewLeadCreationRequestType,
} from 'App/Services/CustomerSpenseWebService';
import SbmDedupeCheckRequestValidator from 'App/Validators/CredilioApi/SbmDedupeCheckRequestValidator';
import SbmLeadCreateRequestValidator from 'App/Validators/CredilioApi/SbmLeadCreateRequestValidator';
import SpenseCreateOrUpdateCustomerRequestValidator from 'App/Validators/CredilioApi/SpenseCreateOrUpdateCustomerRequestValidator';
import SpenseGenerateTokenRequestValidator from 'App/Validators/CredilioApi/SpenseGenerateTokenRequestValidator';
import UpdateSbmCustomerLeadIdRequestValidator from 'App/Validators/Requests/UpdateSbmCustomerLeadIdRequestValidator';

export default class CustomerSpenseWebController {
  @RequestValidator(SpenseGenerateTokenRequestValidator)
  public async generateToken({ request }: HttpContextContract): Promise<CustomerGenerateTokenWebResponseType> {
    return CustomerSpenseWebService.generateToken(request.all() as GenerateTokenRequestPayloadType);
  }

  @RequestValidator(SbmDedupeCheckRequestValidator)
  public async dedupeCheck({ request }: HttpContextContract): Promise<DedupeStatusResponseType> {
    const { mobile, pan } = request.all();
    return CustomerSpenseWebService.dedupeCheck({ mobile, pan });
  }

  @RequestValidator(SpenseCreateOrUpdateCustomerRequestValidator)
  public async createOrUpdateCustomer({ request }: HttpContextContract): Promise<CustomerOrLeadCreateResponseType> {
    return CustomerSpenseWebService.createOrUpdateCustomer(request.all() as CredilioCustomerCreationDataPayload);
  }

  @RequestValidator(SbmLeadCreateRequestValidator)
  public async createNewSbmLead({ request }: HttpContextContract): Promise<CustomerOrLeadCreateResponseType> {
    return CustomerSpenseWebService.createNewSbmLead(request.all() as SbmNewLeadCreationRequestType);
  }

  @RequestValidator(UpdateSbmCustomerLeadIdRequestValidator)
  public async updateSbmCustomerLeadId({
    request,
  }: HttpContextContract): Promise<{ success: boolean; message?: string }> {
    const {
      mobile,
      customerLeadId,
      source,
      organizationName,
      channelName,
      assignedAdvisor,
      advisorCode,
      utmSource,
      utmCampaign,
      referrer,
    } = request.all();
    return CustomerSpenseWebService.updateSbmCustomerLeadId({
      mobile,
      customerLeadId,
      source,
      organizationName,
      channelName,
      assignedAdvisor,
      advisorCode,
      utmSource,
      utmCampaign,
      referrer,
    });
  }
}
