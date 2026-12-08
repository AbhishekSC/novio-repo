import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import { PlatformEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import Mobile from 'App/Models/Mobile';
import CustomerScreenViewService, { ScreenViewResponseType } from 'App/Services/CustomerScreenViewService';
import GetScreenViewDataRequestValidator from 'App/Validators/Requests/GetScreenViewDataRequestValidator';
import SecuredCardDeeplinkRequestValidator from 'App/Validators/Requests/SecuredCardDeeplinkRequestValidator';
import SecuredCardScreenViewRequestValidator from 'App/Validators/Requests/SecuredCardScreenViewRequestValidator';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import { ComponentDataValuesType } from 'Contracts/enums/ScreenView';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';

export default class CustomerScreenViewController {
  public async canRefreshScreen({ auth, request }: HttpContextContract): Promise<{ canRefresh: boolean }> {
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';

    return CustomerScreenViewService.canRefreshScreen(
      auth.user as Mobile,
      request.discoverySession?.isDiscoveryUser,
      appVersion,
    );
  }

  @RequestValidator(GetScreenViewDataRequestValidator)
  public async getScreenViewData({ auth, request }: HttpContextContract): Promise<ScreenViewResponseType[]> {
    const { screen, theme } = request.all();
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';

    // Check if this is a discovery user
    if (request.discoverySession?.isDiscoveryUser) {
      return CustomerScreenViewService.getDiscoveryUserScreenViewData({
        screen,
        appVersion,
        theme,
      });
    }

    // Regular authenticated user
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return CustomerScreenViewService.getCustomerScreenViewData({
      authUser: auth.user as Mobile,
      screen,
      simBindingSignature,
      appVersion,
      theme,
    });
  }

  public async getBottomNavbar({ auth, request }: HttpContextContract): Promise<ComponentDataValuesType[]> {
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';

    // Check if this is a discovery user
    if (request.discoverySession?.isDiscoveryUser) {
      return CustomerScreenViewService.getDiscoveryUserBottomNavbarData();
    }

    // Regular authenticated user
    return CustomerScreenViewService.getBottomNavbarData(auth.user as Mobile, appVersion);
  }

  @RequestValidator(GetScreenViewDataRequestValidator)
  public async getScreenViewComponents({
    request,
  }: HttpContextContract): Promise<{ data: ScreenViewResponseType[]; success: boolean }> {
    const { screen, mobile } = request.all();
    const platform = PlatformEnum.WEB;
    return CustomerScreenViewService.getScreenViewComponents(screen, platform, mobile);
  }

  public async getCardActivationScreen({ auth, request }: HttpContextContract): Promise<{
    screen: CustomerScreenEnum | null;
    action?: {
      screen?: CustomerScreenEnum;
      target: OfferBannerTargetEnum;
    };
  }> {
    // Discovery users don't have card activation
    if (request.discoverySession?.isDiscoveryUser) {
      return { screen: null };
    }

    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return CustomerScreenViewService.getCardActivationScreen(auth.user as Mobile, simBindingSignature);
  }

  @RequestValidator(SecuredCardScreenViewRequestValidator)
  public async getSecuredCardDetailsViewByFd({ request }: HttpContextContract): Promise<ScreenViewResponseType[]> {
    const { fdAmount } = request.all();
    return CustomerScreenViewService.getSecuredCardDetailsViewByFd({ fdAmount });
  }

  @RequestValidator(SecuredCardDeeplinkRequestValidator)
  public async handleSecuredCardDeeplinkJourney({
    auth,
    request,
  }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { variation } = request.all();
    return CustomerScreenViewService.handleSecuredCardDeeplinkJourney(auth.user as Mobile, variation);
  }
}
