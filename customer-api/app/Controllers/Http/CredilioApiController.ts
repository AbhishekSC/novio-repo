import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import RequestValidator from 'App/Decorators/RequestValidator';
import { NewUserResponseDataType } from 'App/Libraries/CredilioApi/CreditCardLead/User';
import Mobile from 'App/Models/Mobile';
import CleverTapService from 'App/Services/CleverTapService';
import CreditCardLeadService from 'App/Services/CreditCardLeadService';
import CustomerBureauService, { CustomerBureauReportResponseType } from 'App/Services/CustomerBureauService';
import CustomerDeviceService, { MobileDetailsResponseType } from 'App/Services/CustomerDeviceService';
import CustomerRegistrationService, {
  CustomerLeadSbmAttributionMetaDetailsType,
} from 'App/Services/CustomerRegistrationService';
import ValuePackService, { OrgCustomerValuePacksType } from 'App/Services/ValuePackService';
import YesBankSimBindingService, { YesBankCustomerCreationDataPayload } from 'App/Services/YesBankSimBindingService';
import BureauReportValidator from 'App/Validators/CredilioApi/BureauReportValidator';
import CreateOrUpdateCredilioUserRequestValidator from 'App/Validators/CredilioApi/CreateOrUpdateCredilioUserRequestValidator';
import GetCustomerValuePackRequestValidator from 'App/Validators/CredilioApi/GetCustomerValuePackRequestValidator';
import RblNovioMarkCardIssuedRequestValidator from 'App/Validators/CredilioApi/RblNovioMarkCardIssuedRequestValidator';
import RblNovioMixPanelCleverTapEventsRequestValidator from 'App/Validators/CredilioApi/RblNovioMixPanelCleverTapEventsRequestValidator';
import { RblNovioMixPanelCleverTapEventsPayloadType } from 'Contracts/types/CleverTap';
import UnregisteredCustomerEventValidator from 'App/Validators/CredilioApi/UnregisteredCustomerEventValidator';
import {
  HandleUnregisteredCustomerCleverTapEventType,
  RblNovioMarkCardIssuedRequestPayloadType,
} from 'Contracts/types/CreditCard';
import SbmCustomerLeadSourceRequestValidator from 'App/Validators/CredilioApi/SbmCustomerLeadSourceRequestValidator';
import CustomerLeadSbmAttributionMetaDetailsRequestValidator from 'App/Validators/Requests/CustomerLeadSbmAttributionMetaDetailsRequestValidator';
import StoreYesBankCustomerRequestValidator from 'App/Validators/Requests/StoreYesBankCustomerRequestValidator';
import { StatusResponseType } from 'Contracts/types/SimBinding';
import UpdateYesBankCustomerRequestValidator from 'App/Validators/Models/UpdateYesBankCustomerRequestValidator';
import UpdateLeadReassignmentRequestValidator from 'App/Validators/CredilioApi/UpdateLeadReassignmentRequestValidator';
import AdvisorReassignmentService, { UpdateLeadReassignmentPayloadType } from 'App/Services/AdvisorReassignmentService';
import NovioCardsService, { CheckHasCardIssuedOrPostFdLenderResponseType } from 'App/Services/NovioCardsService';
import CheckHasCardIssuedOrPostFdLenderRequestValidator from 'App/Validators/CredilioApi/CheckHasCardIssuedOrPostFdLenderRequestValidator';

export default class CredilioApiController {
  @RequestValidator(CheckHasCardIssuedOrPostFdLenderRequestValidator)
  public async checkHasCardIssuedOrPostFdLender({
    request,
  }: HttpContextContract): Promise<CheckHasCardIssuedOrPostFdLenderResponseType> {
    const { mobile } = request.all();
    return NovioCardsService.checkHasCardIssuedOrPostFdLender(mobile);
  }

  @RequestValidator(BureauReportValidator)
  public async getBureauReport({ request }: HttpContextContract): Promise<CustomerBureauReportResponseType> {
    const { mobile } = request.all();
    return CustomerBureauService.getBureauReportByMobile({ mobile });
  }

  public async getMobileDetails({ request }: HttpContextContract): Promise<MobileDetailsResponseType | null> {
    const { mobile } = request.all();
    return CustomerDeviceService.getDeviceInformation(mobile);
  }

  @RequestValidator(CreateOrUpdateCredilioUserRequestValidator)
  public async createOrUpdateCredilioUser({ auth, request }: HttpContextContract): Promise<NewUserResponseDataType> {
    const { isFiltered, utmApplyFor } = request.all();
    return CreditCardLeadService.createOrUpdateCredilioUser(auth.user as Mobile, isFiltered, utmApplyFor);
  }

  @RequestValidator(GetCustomerValuePackRequestValidator)
  public async getCustomerValuePack({
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<OrgCustomerValuePacksType>> {
    const { page, limit, fromDate, toDate, utmOrgCode } = request.all();
    return ValuePackService.getCustomerValuePackReport({ page, limit, fromDate, toDate, utmOrgCode });
  }

  @RequestValidator(RblNovioMixPanelCleverTapEventsRequestValidator)
  public async handleRblNovioMixPanelCleverTapEvents({ request }: HttpContextContract): Promise<{ success: boolean }> {
    return CleverTapService.handleRblNovioMixPanelCleverTapEvents(
      request.all() as RblNovioMixPanelCleverTapEventsPayloadType,
    );
  }

  @RequestValidator(RblNovioMarkCardIssuedRequestValidator)
  public async handleRblNovioMarkCardIssued({ request }: HttpContextContract): Promise<{ success: boolean }> {
    return CreditCardLeadService.handleRblNovioMarkCardIssued(
      request.all() as RblNovioMarkCardIssuedRequestPayloadType,
    );
  }

  @RequestValidator(UnregisteredCustomerEventValidator)
  public async handleUnregisteredCustomerCleverTapEvent({
    request,
  }: HttpContextContract): Promise<{ success: boolean }> {
    return CustomerRegistrationService.handleUnregisteredCustomerCleverTapEvent(
      request.all() as HandleUnregisteredCustomerCleverTapEventType,
    );
  }

  @RequestValidator(SbmCustomerLeadSourceRequestValidator)
  public async handlerSbmCustomerLeadSource({ request }: HttpContextContract): Promise<{ success: boolean }> {
    const { customerLeadId, source } = request.all();
    return CustomerRegistrationService.handlerSbmCustomerLeadSource({ customerLeadId, source });
  }

  @RequestValidator(CustomerLeadSbmAttributionMetaDetailsRequestValidator)
  public async customerLeadSbmAttributionMetaDetails({
    request,
  }: HttpContextContract): Promise<{ success: boolean; data: CustomerLeadSbmAttributionMetaDetailsType }> {
    const { customerCode } = request.all();
    return CustomerRegistrationService.customerLeadSbmAttributionMetaDetails(customerCode);
  }

  @RequestValidator(StoreYesBankCustomerRequestValidator)
  public async storeYesBankCustomerDetails({ request }: HttpContextContract): Promise<StatusResponseType> {
    const payload = request.all();
    return YesBankSimBindingService.storeCustomerDetails(payload as YesBankCustomerCreationDataPayload);
  }

  @RequestValidator(UpdateYesBankCustomerRequestValidator)
  public async updateYesBankCustomerDetails({ request }: HttpContextContract): Promise<StatusResponseType> {
    const {
      credilioLeadId,
      mobile,
      applicationReferenceNumber,
      isCardIssued,
      cardIssuedDate,
      status,
      subStatus,
      techStatus,
      lenderName,
      cardName,
      leadDate,
      advisorCode,
      assignedAdvisor,
      organizationCode,
      organizationName,
      currentRelationshipManagerName,
      regionalSalesManagerName,
      channelName,
      submitDate,
    } = request.all();
    return YesBankSimBindingService.updateCustomerDetails({
      credilioLeadId,
      mobile,
      applicationReferenceNumber,
      isCardIssued,
      cardIssuedDate,
      status,
      subStatus,
      techStatus,
      lenderName,
      cardName,
      leadDate,
      advisorCode,
      assignedAdvisor,
      organizationCode,
      organizationName,
      currentRelationshipManagerName,
      regionalSalesManagerName,
      channelName,
      submitDate,
    });
  }

  @RequestValidator(UpdateLeadReassignmentRequestValidator)
  public async updateLeadReassignment({ request }: HttpContextContract): Promise<{ success: boolean }> {
    const payload = request.all() as UpdateLeadReassignmentPayloadType;
    return AdvisorReassignmentService.updateLeadReassignment(payload);
  }
}
