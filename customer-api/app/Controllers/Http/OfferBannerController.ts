import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import OfferBannerService, { BannersResponseType } from 'App/Services/OfferBannerService';
import BannerRequestValidator from 'App/Validators/Requests/BannerRequestValidator';

export default class OfferBannerController {
  @RequestValidator(BannerRequestValidator)
  public async getBanners({ auth, request }: HttpContextContract): Promise<BannersResponseType> {
    const { screen } = request.all();
    return OfferBannerService.getBanners(auth.user as Mobile, screen);
  }
}
