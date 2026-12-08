import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Mobile from 'App/Models/Mobile';
import CustomerWalletService, { CustomerWalletDetails } from 'App/Services/CustomerWalletService';
import DiscoverySessionService from 'App/Services/DiscoverySessionService';
import { RequestHeaderEnum } from 'Contracts/enums/Core';

export default class CustomerWalletController {
  public async getCustomerWalletDetails({ auth, request }: HttpContextContract): Promise<CustomerWalletDetails> {
    const discoveryToken = request.header('authorization')?.replace('Bearer ', '') || '';
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';

    const discoveryJourney = await DiscoverySessionService.handleTokenBasedJourney(discoveryToken);
    if (discoveryJourney.isDiscoveryUser) {
      const discoverySession = await DiscoverySessionService.getSessionByToken(discoveryToken);
      if (discoverySession && !discoverySession.isExpired()) {
        return CustomerWalletService.getDiscoveryUserWalletDetails(discoveryToken, appVersion);
      }
    }

    return CustomerWalletService.getCustomerWalletDetails(auth.user as Mobile, appVersion, simBindingSignature);
  }
}
