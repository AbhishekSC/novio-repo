import { type HttpContext } from '@adonisjs/core/http';
import WalletDetailsService from '#services/wallet_details_service';
import CustomerIdentity from '#helpers/customer_identity';

export default class WalletDetailsController {
  public async show(ctx: HttpContext): Promise<void> {
    const { request, response } = ctx;
    const customerId = await CustomerIdentity.fromRequest(ctx);
    const appVersion = (request.qs().appVersion ?? request.header('x-app-version')) as string | undefined;
    const simBindingSignature = (request.qs().simBindingSignature ?? request.header('x-binding-signature')) as
      | string
      | undefined;

    const result = await WalletDetailsService.getCustomerWalletDetails(customerId, appVersion, simBindingSignature);
    response.status(200).send(result);
  }

  public async discovery({ request, response }: HttpContext): Promise<void> {
    const appVersion = (request.qs().appVersion ?? request.header('x-app-version')) as string | undefined;
    const result = await WalletDetailsService.getDiscoveryUserWalletDetails(appVersion);
    response.status(200).send(result);
  }
}
