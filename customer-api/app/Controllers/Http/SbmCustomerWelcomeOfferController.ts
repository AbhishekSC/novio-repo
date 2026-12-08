import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import SbmCustomerWelcomeOfferService from 'App/Services/SbmCustomerWelcomeOfferService';
import StoreSbmWelcomeOfferRequestValidator from 'App/Validators/Requests/StoreSbmWelcomeOfferRequestValidator';
import { OfferRedemptionDetailsResponseType, WelcomeOfferResponseType } from 'Contracts/types/WelcomeOffer';

export default class SbmCustomerWelcomeOfferController {
  @RequestValidator(StoreSbmWelcomeOfferRequestValidator)
  public async storeSelectedWelcomeOffers({ request, auth }: HttpContextContract): Promise<WelcomeOfferResponseType> {
    const { selectedOffer } = request.all();
    return SbmCustomerWelcomeOfferService.storeSelectedWelcomeOffers(auth.user as Mobile, selectedOffer);
  }

  public async getCurrentScreenWithRedemptionDetails({
    auth,
  }: HttpContextContract): Promise<Partial<WelcomeOfferResponseType>> {
    return SbmCustomerWelcomeOfferService.getCurrentScreenWithRedemptionDetails(auth.user as Mobile);
  }

  public async getOfferRedemptionDetails({ auth }: HttpContextContract): Promise<OfferRedemptionDetailsResponseType> {
    return SbmCustomerWelcomeOfferService.getOfferRedemptionDetails(auth.user as Mobile);
  }
}
