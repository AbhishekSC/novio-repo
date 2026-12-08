import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import CreditCardService, { GetRecommendationType } from 'App/Services/CreditCardService';
import AddCustomerCreditCardRequestValidator from 'App/Validators/Requests/AddCustomerCreditCardRequestValidator';
import { SuccessType } from 'Contracts/types/Core';
import {
  CustomerCardPopupType,
  CustomerCreditCardListType,
  CustomerCreditCardResponseType,
} from 'Contracts/types/CustomerCreditCard';
import { RecommendationDataType } from 'App/Services/RecommendationService';
import CustomerCreditCardUpdateRequestValidator from 'App/Validators/Requests/CustomerCreditCardUpdateRequestValidator';

export default class CreditCardController {
  public async getAllCreditCards({ auth }: HttpContextContract): Promise<CustomerCreditCardListType> {
    return CreditCardService.getAllCreditCards(auth.user as Mobile);
  }

  public async getCardPopup({ auth }: HttpContextContract): Promise<CustomerCardPopupType> {
    return CreditCardService.getCardForPopup(auth.user as Mobile);
  }

  public async fetchAllCreditCards({ auth }: HttpContextContract): Promise<{ data: CustomerCreditCardResponseType[] }> {
    return CreditCardService.fetchAllCreditCards(auth.user as Mobile);
  }

  @RequestValidator(AddCustomerCreditCardRequestValidator)
  public async addNewCreditCard({
    auth,
    request,
  }: HttpContextContract): Promise<SuccessType & { data: Partial<CustomerCreditCardResponseType> }> {
    const { lenderId } = request.all();
    return CreditCardService.addNewCreditCard(auth.user as Mobile, { lenderId });
  }

  @RequestValidator(CustomerCreditCardUpdateRequestValidator)
  public async updateCreditCard({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { id, creditCardVariantId, creditCardNetworkId, latitude, longitude } = request.all();
    return CreditCardService.updateCreditCard(auth.user as Mobile, {
      id,
      creditCardVariantId,
      creditCardNetworkId,
      latitude,
      longitude,
    });
  }

  public async removeCreditCard({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const { id } = request.all();
    return CreditCardService.removeCreditCard(auth.user as Mobile, { id });
  }

  public async getRecommendationList({ auth }: HttpContextContract): Promise<RecommendationDataType | null> {
    return CreditCardService.getRecommendationList(auth.user as Mobile);
  }

  public async getRecommendation({ auth }: HttpContextContract): Promise<GetRecommendationType> {
    return CreditCardService.getRecommendation(auth.user as Mobile);
  }

  public getSecuredCardsList(): Record<string, unknown>[] {
    return CreditCardService.getSecuredCardsList();
  }

  public getSecuredCardsVariationA(): Record<string, unknown>[] {
    return CreditCardService.getSecuredCardsVariationA();
  }
}
