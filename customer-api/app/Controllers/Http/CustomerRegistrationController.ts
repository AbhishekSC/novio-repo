import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import CustomerRegistrationService, {
  CustomerDefaultResponseType,
  MobileWithHashType,
  RegistrationSuccessResponseType,
} from 'App/Services/CustomerRegistrationService';
import RequestValidator from 'App/Decorators/RequestValidator';
import CustomerMobileHashValidator from 'App/Validators/Requests/CustomerMobileHashValidator';
import CustomerRegistrationVerifyOtpRequestValidator from 'App/Validators/Requests/CustomerRegistrationVerifyOtpRequestValidator';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import { AuthTokenResponseType } from 'Contracts/types/Auth';
import ConfirmMismatchedMobileRequestValidator from 'App/Validators/Requests/ConfirmMismatchedMobileRequestValidator';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import MobileRequestValidator from 'App/Validators/Requests/MobileRequestValidator';
import { CustomerTypeEnum } from 'Contracts/enums/Customer';
import Mobile from 'App/Models/Mobile';
import CustomerRegistrationNameCaptureRequestValidator from 'App/Validators/Requests/CustomerRegistrationNameCaptureRequestValidator';
import CustomerRegistrationPersonalInfoRequestValidator from 'App/Validators/Requests/CustomerRegistrationPersonalInfoRequestValidator';

export default class CustomerRegistrationController {
  @RequestValidator(MobileRequestValidator)
  public async checkExistingCustomer({ request }: HttpContextContract): Promise<{ captureFullName: boolean }> {
    const { mobile } = request.all();
    return CustomerRegistrationService.checkExistingCustomer(mobile);
  }

  @RequestValidator(CustomerMobileHashValidator)
  public async createHashAndMobileV2({
    request,
    auth,
  }: HttpContextContract): Promise<AuthTokenResponseType & { customerType: CustomerTypeEnum }> {
    const data = request.body();
    const discoveryToken = request.header('authorization')?.replace('Bearer ', '') || '';
    return CustomerRegistrationService.storeMobileAndDeviceHashV2(data as MobileWithHashType, auth, discoveryToken);
  }

  public async customerRegistrationRequestOtp({
    auth,
  }: HttpContextContract): Promise<{ otp: number | null; customerType: CustomerTypeEnum }> {
    return CustomerRegistrationService.requestOtp(auth.user as CustomerRegistration);
  }

  @RequestValidator(CustomerRegistrationVerifyOtpRequestValidator)
  public async customerRegistrationVerifyOtpV2({
    auth,
    request,
  }: HttpContextContract): Promise<RegistrationSuccessResponseType | null> {
    const { otp, journeyType, appsFlyerId, securedCardVariation } = request.all();
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return CustomerRegistrationService.verifyOtpV2({
      otp,
      customerInRegistration: auth.user as CustomerRegistration,
      auth,
      simBindingSignature,
      journeyType,
      appsFlyerId,
      securedCardVariation,
      appVersion,
    });
  }

  /*
   * API not in use
   * To use this api please handle bureau service api in CustomerRegistrationService.storeCustomerPan method
   */
  public async storeCustomerPan(): Promise<RegistrationSuccessResponseType | null | boolean> {
    return true;
    // let data = request.body() as StorePanType;

    // data.fullName = data.middleName
    //   ? [data.firstName, data.middleName, data.lastName].join(' ')
    //   : [data.firstName, data.lastName].join(' ');

    // data = await validator.validate(new CustomerPanRequestValidator(data));

    // const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    // return CustomerRegistrationService.storeCustomerPan(data, auth.user.id, auth, simBindingSignature);
  }

  public async getMismatchedMobile({ auth }: HttpContextContract): Promise<{ mobile: string | null }> {
    return CustomerRegistrationService.getMismatchedMobile(auth.user as CustomerRegistration);
  }

  @RequestValidator(ConfirmMismatchedMobileRequestValidator)
  public async confirmMismatchedMobile({
    request,
    auth,
  }: HttpContextContract): Promise<Partial<CustomerRegistration> | null> {
    const { mobile } = request.body();
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return CustomerRegistrationService.confirmMismatchedMobile(
      auth,
      {
        confirmedMismatchedMobile: mobile,
      },
      simBindingSignature,
    );
  }

  @RequestValidator(CustomerRegistrationNameCaptureRequestValidator)
  public async storeName({ auth, request }: HttpContextContract): Promise<CustomerDefaultResponseType> {
    const { fullName } = request.all();
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return CustomerRegistrationService.storeName((auth.user as Mobile).customerId, simBindingSignature, fullName);
  }

  @RequestValidator(CustomerRegistrationPersonalInfoRequestValidator)
  public async storePersonalInfo({ auth, request }: HttpContextContract): Promise<CustomerDefaultResponseType> {
    const { fullName, pan, birthDate } = request.all();
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return CustomerRegistrationService.storePersonalInfo({
      customerId: (auth.user as Mobile).customerId,
      simBindingSignature,
      fullName,
      pan,
      birthDate,
    });
  }
}
