import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import CustomerAuthService from 'App/Services/CustomerAuthService';
import { StatusType } from 'Contracts/types/Core';
import RequestValidator from 'App/Decorators/RequestValidator';
import LoginRequestValidator from 'App/Validators/Requests/LoginRequestValidator';
import MobileRequestValidator from 'App/Validators/Requests/MobileRequestValidator';
import HashRequestValidator from 'App/Validators/Requests/HashRequestValidator';
import InitJourneyRequestValidator from 'App/Validators/Requests/InitJourneyRequestValidator';
import { AuthTokenResponseType } from 'Contracts/types/Auth';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import Mobile from 'App/Models/Mobile';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import { CustomerDetailsCaptureTypeEnum, CustomerTypeEnum } from 'Contracts/enums/Customer';
import CustomerService from 'App/Services/CustomerService';
import { CustomerRegistrationScreenMappingsV2 } from 'Contracts/constants/CustomerRegistration';
import DiscoverySessionService, { InitJourneyResponseType } from 'App/Services/DiscoverySessionService';
import SbmVisaMigrationService from 'App/Services/SbmVisaMigrationService';

export default class AuthController {
  @RequestValidator(MobileRequestValidator)
  public async requestOtp({ request }: HttpContextContract): Promise<{ otp: number | null }> {
    const { mobile } = request.all();
    return CustomerAuthService.requestOtp({ mobile });
  }

  @RequestValidator(LoginRequestValidator)
  public async login({ request, auth }: HttpContextContract): Promise<{ type: string; token: string }> {
    const { mobile, otp } = request.all();
    return CustomerAuthService.login({ mobile, otp }, auth);
  }

  public async logout({ auth }: HttpContextContract): Promise<StatusType> {
    await auth.logout();
    return { status: true };
  }

  @RequestValidator(HashRequestValidator)
  public async getToken({ request, auth }: HttpContextContract): Promise<Partial<AuthTokenResponseType>> {
    const { hash } = request.all();
    return CustomerAuthService.getToken(hash, auth);
  }

  @RequestValidator(InitJourneyRequestValidator)
  public async initJourney({ request }: HttpContextContract): Promise<InitJourneyResponseType> {
    const { hash, deviceId } = request.all();
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;

    return DiscoverySessionService.initJourney({
      token: request.bearerToken,
      deviceHash: hash,
      deviceId,
      appVersion,
    });
  }

  public async getRedirectionScreen({ request, auth }: HttpContextContract): Promise<{
    screen: string | null;
    customerType: CustomerTypeEnum;
    token?: string;
  }> {
    // Check if this is a discovery user (authenticated via discovery token)
    if (request.discoverySession?.isDiscoveryUser) {
      return {
        screen: RegistrationScreenEnum.DISCOVERY_DASHBOARD,
        customerType: CustomerTypeEnum.NEW,
        token: request.discoverySession.token,
      };
    }

    const user = auth.user;
    const guard = auth.defaultGuard;

    // No user and no discovery session - new user going to registration
    if (!user) {
      return { screen: RegistrationScreenEnum.SIM_BINDING_SCREEN, customerType: CustomerTypeEnum.NEW };
    }

    if (guard === 'customerRegistration') {
      let customerType = CustomerTypeEnum.NEW;
      if (auth?.user?.mobile) {
        const existingCustomer = await CustomerService.getCustomerByMobile(auth.user.mobile);
        if (existingCustomer) {
          customerType = CustomerTypeEnum.EXISTING;
        }
      }

      return { screen: (user as CustomerRegistration).action?.screen, customerType };
    }

    if (guard === 'api') {
      const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
      const redirectionScreen = await CustomerAuthService.getRedirectionScreen(user as Mobile, simBindingSignature);
      return {
        ...redirectionScreen,
        customerType: CustomerTypeEnum.EXISTING,
      };
    }
    return { screen: RegistrationScreenEnum.CUSTOMER_DASHBOARD, customerType: CustomerTypeEnum.EXISTING };
  }

  public async getRedirectionScreenV2({ request, auth }: HttpContextContract): Promise<{
    screen: string | null;
    customerType: CustomerTypeEnum;
    customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
    token?: string;
  }> {
    // Check if this is a discovery user (authenticated via discovery token)
    if (request.discoverySession?.isDiscoveryUser) {
      return {
        screen: RegistrationScreenEnum.DISCOVERY_DASHBOARD,
        customerType: CustomerTypeEnum.NEW,
        token: request.discoverySession.token,
      };
    }

    const user = auth.user;
    const guard = auth.defaultGuard;

    // No user and no discovery session - new user going to registration
    if (!user) {
      return { screen: RegistrationScreenEnum.SIM_BINDING_SCREEN, customerType: CustomerTypeEnum.NEW };
    }

    if (guard === 'customerRegistration') {
      let customerType = CustomerTypeEnum.NEW;
      let customerDetailsCaptureType: CustomerDetailsCaptureTypeEnum | undefined | null;
      if (auth?.user?.mobile) {
        const existingCustomer = await CustomerService.getCustomerByMobile(auth.user.mobile);
        if (existingCustomer) {
          customerType = CustomerTypeEnum.EXISTING;
          customerDetailsCaptureType = existingCustomer.meta?.customerDetailsCaptureType;
        }

        // Check for visa migration flow
        const migrationResult = await SbmVisaMigrationService.checkVisaMigrationFlow(auth.user.mobile);
        if (migrationResult.requiresMigration) {
          return {
            screen: migrationResult.screen ?? null,
            customerType: migrationResult.customerType ?? CustomerTypeEnum.EXISTING,
            customerDetailsCaptureType: migrationResult.customerDetailsCaptureType,
          };
        }
      }

      return {
        screen: CustomerRegistrationScreenMappingsV2[(user as CustomerRegistration).status] ?? null,
        customerType,
        customerDetailsCaptureType,
      };
    }

    if (guard === 'api') {
      const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

      // Check for visa migration flow
      if (auth?.user?.mobile) {
        const migrationResult = await SbmVisaMigrationService.checkVisaMigrationFlow((user as Mobile).mobile);
        if (migrationResult.requiresMigration) {
          return {
            screen: migrationResult.screen ?? null,
            customerType: migrationResult.customerType ?? CustomerTypeEnum.EXISTING,
            customerDetailsCaptureType: migrationResult.customerDetailsCaptureType,
          };
        }
      }

      const redirectionScreen = await CustomerAuthService.getRedirectionScreen(user as Mobile, simBindingSignature);
      return {
        ...redirectionScreen,
        customerType: CustomerTypeEnum.EXISTING,
      };
    }
    return { screen: RegistrationScreenEnum.CUSTOMER_DASHBOARD, customerType: CustomerTypeEnum.EXISTING };
  }
}
