import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import DealsService, {
  DealsFiltersResponseType,
  GetCityListResponseType,
  DealsRecommendationResponseType,
  GetOnlineDealsResponseType,
  GetOfflineDealsResponseType,
  DealDetailsType,
  DealDetailsCacheDataType,
  DealListResponseType,
  OnlineFilterDealRequestType,
  SearchDealType,
  OfflineFilterDealRequestType,
} from 'App/Services/DealsService';
import GetDealsRequestValidator from 'App/Validators/Requests/GetDealsRequestValidator';
import { BureauAddress } from 'Contracts/types/Bureau';
import FetchLatestDealsRequestValidator from 'App/Validators/Requests/FetchLatestDealsRequestValidator';
import DealsRecommendationRequestValidator from 'App/Validators/Requests/DealsRecommendationRequestValidator';
import SearchOfflineDealsRequestValidator from 'App/Validators/Requests/SearchOfflineDealsRequestValidator';
import SearchOnlineDealsRequestValidator from 'App/Validators/Requests/SearchOnlineDealsRequestValidator';
import CalculatedDealDiscountRequestValidator from 'App/Validators/Requests/CalculatedDealDiscountRequestValidator';
import GetDealDescriptionRequestValidator from 'App/Validators/Requests/GetDealDescriptionRequestValidator';
import DealListRequestValidator from 'App/Validators/Requests/DealListRequestValidator';
import DealDetailsRequestValidator from 'App/Validators/Requests/DealDetailsRequestValidator';

export default class DealsController {
  @RequestValidator(FetchLatestDealsRequestValidator)
  public async fetchLatestDeals({ request, auth }: HttpContextContract): Promise<void> {
    const { latitude, longitude } = request.all();
    await DealsService.fetchLatestDeals(auth.user as Mobile, { latitude, longitude });
  }

  @RequestValidator(DealDetailsRequestValidator)
  public async getDealDetails({ auth, request }: HttpContextContract): Promise<DealDetailsType | null> {
    const { brandCode, latitude, longitude } = request.body();
    return DealsService.getDealDetails(auth.user as Mobile, brandCode, latitude, longitude);
  }

  @RequestValidator(CalculatedDealDiscountRequestValidator)
  public async getCalculatedDealDiscount({ request, auth }: HttpContextContract): Promise<DealDetailsType> {
    const { brandCode, purchaseAmount } = request.all();
    return DealsService.getCalculatedDealDiscount(auth.user as Mobile, { purchaseAmount, brandCode });
  }

  @RequestValidator(GetDealDescriptionRequestValidator)
  public async getDealDescription({ request, auth }: HttpContextContract): Promise<Partial<DealDetailsCacheDataType>> {
    const { brandCode, offerCode } = request.all();
    return DealsService.getDealDescription(auth.user as Mobile, { offerCode, brandCode });
  }

  @RequestValidator(DealsRecommendationRequestValidator)
  public async getDealsRecommendation({
    request,
    auth,
  }: HttpContextContract): Promise<DealsRecommendationResponseType> {
    const { brandCode, maxSaving, brandDisplayName, purchaseAmountByUser } = request.all();
    return DealsService.getDealsRecommendation(auth.user as Mobile, {
      brandCode,
      maxSaving,
      brandDisplayName,
      purchaseAmountByUser,
    });
  }

  public async getBureauAddress({ auth }: HttpContextContract): Promise<BureauAddress[]> {
    return DealsService.getBureauAddress(auth.user as Mobile);
  }

  public async getCities({ request, auth }: HttpContextContract): Promise<GetCityListResponseType[]> {
    const { term } = request.all();
    return DealsService.getCities(auth.user as Mobile, term);
  }

  @RequestValidator(GetDealDescriptionRequestValidator)
  public async shareDeal({
    request,
    auth,
  }: HttpContextContract): Promise<{ shareableText: string; shareableTextHTML: string }> {
    const { offerCode, brandCode } = request.body();
    return DealsService.shareDeal(auth.user as Mobile, {
      offerCode,
      brandCode,
    });
  }

  public async getOnlineDeals({ auth }: HttpContextContract): Promise<GetOnlineDealsResponseType> {
    return DealsService.getOnlineDeals(auth.user as Mobile);
  }

  @RequestValidator(DealListRequestValidator)
  public async getOnlineFilteredDeals({ auth, request }: HttpContextContract): Promise<DealListResponseType> {
    const filterData = request.body();
    return DealsService.getOnlineFilteredDeals(auth.user as Mobile, filterData as OnlineFilterDealRequestType);
  }

  @RequestValidator(DealListRequestValidator)
  public async getOnlineFilters({ request, auth }: HttpContextContract): Promise<DealsFiltersResponseType> {
    const { ...filters } = request.all();
    return DealsService.getOnlineFilters(auth.user as Mobile, { filters });
  }

  @RequestValidator(SearchOnlineDealsRequestValidator)
  public async searchOnlineDeals({ request, auth }: HttpContextContract): Promise<SearchDealType[]> {
    const { term } = request.all();
    return DealsService.searchOnlineDeals(auth.user as Mobile, term);
  }

  @RequestValidator(GetDealsRequestValidator)
  public async getOfflineDeals({ request, auth }: HttpContextContract): Promise<GetOfflineDealsResponseType> {
    const { latitude, longitude } = request.all();
    return DealsService.getOfflineDeals(auth.user as Mobile, { latitude, longitude });
  }

  @RequestValidator(DealListRequestValidator)
  public async getOfflineFilteredDeals({ auth, request }: HttpContextContract): Promise<DealListResponseType> {
    const filterData = request.body();
    return DealsService.getOfflineFilteredDeals(auth.user as Mobile, filterData as OfflineFilterDealRequestType);
  }

  @RequestValidator(DealListRequestValidator)
  public async getOfflineFilters({ request, auth }: HttpContextContract): Promise<DealsFiltersResponseType> {
    const { latitude, longitude, ...filters } = request.all();
    return DealsService.getOfflineFilters(auth.user as Mobile, { latitude, longitude, filters });
  }

  @RequestValidator(SearchOfflineDealsRequestValidator)
  public async searchOfflineDeals({ request, auth }: HttpContextContract): Promise<SearchDealType[]> {
    const { latitude, longitude, term } = request.all();
    return DealsService.searchOfflineDeals(auth.user as Mobile, { latitude, longitude, term });
  }
}
