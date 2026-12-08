import Mobile from 'App/Models/Mobile';
import { SuccessType } from 'Contracts/types/Core';
import CustomerService from './CustomerService';
import CustomerCreditCardService from './CustomerCreditCardService';
import { LenderEnum } from 'Contracts/enums/Lender';
import {
  CustomerCardPopupType,
  CustomerCreditCardListType,
  CustomerCreditCardResponseType,
} from 'Contracts/types/CustomerCreditCard';
import { CustomerCreditCardScreenEnum } from 'Contracts/enums/CustomerCreditCard';
import DealsService from './DealsService';
import { BannerResponseType } from './OfferBannerService';
import RecommendationService, { RecommendationDataType } from './RecommendationService';
import { CreditCardMasterType } from 'Contracts/types/CreditCard';
import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import { SecuredCardsList, SecuredCardsListVariationA } from 'Contracts/constants/SecuredCards';

export type GetRecommendationType = {
  recommendations: CreditCardMasterType[];
  showBanner: boolean;
  lenderIcons: string[];
  sbmBanner?: BannerResponseType;
};

class CreditCardService {
  public async getAllCreditCards(authUser: Mobile): Promise<CustomerCreditCardListType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const allCustomerCreditCards = await CustomerCreditCardService.getAllCreditCards(customer);

    const { verifiedCardsCount, notVerifiedCardsCount } =
      CustomerCreditCardService.getVerifiedNonVerifiedCount(allCustomerCreditCards);

    const [updatedCustomerCreditCards] = await Promise.all([
      DealsService.getCardWiseOnlineDealCount(authUser, allCustomerCreditCards),
    ]);

    return {
      data: updatedCustomerCreditCards,
      totalCardsCount: updatedCustomerCreditCards.length,
      verifiedCardsCount,
      notVerifiedCardsCount,
    };
  }

  public async fetchAllCreditCards(
    authUser: Mobile,
  ): Promise<{ data: CustomerCreditCardResponseType[]; screen: CustomerCreditCardScreenEnum | null }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const data = await CustomerCreditCardService.fetchAllCreditCards(customer);
    return {
      data,
      screen: data.length
        ? CustomerCreditCardScreenEnum.SHOW_NEW_CARDS_FETCHED_SCREEN
        : CustomerCreditCardScreenEnum.SELECT_LENDER_SCREEN,
    };
  }

  public async addNewCreditCard(
    authUser: Mobile,
    { lenderId }: { lenderId: LenderEnum },
  ): Promise<SuccessType & { data: Partial<CustomerCreditCardResponseType> }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    return CustomerCreditCardService.addNewCreditCard(customer, { lenderId });
  }

  public async updateCreditCard(
    authUser: Mobile,
    {
      id,
      creditCardVariantId,
      creditCardNetworkId,
      latitude,
      longitude,
    }: { id: number; creditCardVariantId: string; creditCardNetworkId: string; latitude: string; longitude: string },
  ): Promise<SuccessType> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    return CustomerCreditCardService.updateCreditCard(customer, {
      id,
      creditCardVariantId,
      creditCardNetworkId,
      latitude,
      longitude,
    });
  }

  public async removeCreditCard(authUser: Mobile, { id }: { id: number }): Promise<SuccessType> {
    await CustomerService.getCustomer({ mobile: authUser });

    return CustomerCreditCardService.removeCreditCard({ id });
  }

  public async getRecommendationList(customerMobile: Mobile): Promise<RecommendationDataType | null> {
    return RecommendationService.getCreditCardRecommendationList({ customerMobile, sliceCreditCard: 5 });
  }

  public async getRecommendation(customerMobile: Mobile): Promise<GetRecommendationType> {
    await customerMobile.load('sbmCustomerDetail');

    const recommendationsData = await RecommendationService.getCreditCardRecommendationList({
      customerMobile,
      sliceCreditCard: 5,
    });

    return {
      recommendations: recommendationsData.creditCard.data,
      lenderIcons: recommendationsData.lenderIcons,
      showBanner:
        !customerMobile.sbmCustomerDetail?.cardIssued &&
        RecommendationService.showSbmBanner(recommendationsData.creditCard.unsecuredCardCount) &&
        recommendationsData.showBanner,
      sbmBanner: recommendationsData.banner,
    };
  }

  public async getCardForPopup(authUser: Mobile): Promise<CustomerCardPopupType> {
    try {
      const customer = await CustomerService.getCustomer({ mobile: authUser });
      const customerCards = await this.getAllCreditCards(authUser);

      let showPopup = false;
      let customerCardFound = customerCards.totalCardsCount > 0;
      if (customerCardFound) {
        const isVerifiedCardExist = customerCards.data.find((card) => card.isVerified === true);
        if (isVerifiedCardExist) {
          showPopup = false;
        } else {
          if (customer.lastPopupDate === null || customer.lastPopupDate < DateTime.now().minus({ hours: 48 })) {
            showPopup = true;
            await Customer.validateUpdate(customer.id, { lastPopupDate: DateTime.now() });
          } else {
            showPopup = false;
          }
        }
      } else {
        if (!customer.lastPopupDate) {
          showPopup = true;
          customerCardFound = false;
          await Customer.validateUpdate(customer.id, { lastPopupDate: DateTime.now() });
        }
      }
      return {
        showPopup,
        popupImageUrl: this.getPopupImageUrl(),
        customerCardFound,
        cardCounts: customerCards.totalCardsCount,
      };
    } catch (error) {
      return {
        showPopup: false,
        popupImageUrl: this.getPopupImageUrl(),
        customerCardFound: false,
        cardCounts: 0,
      };
    }
  }

  private getPopupImageUrl(): string {
    return 'https://cdn.novio.in/banners/app-card.gif';
  }

  public getSecuredCardsList(): Record<string, unknown>[] {
    return SecuredCardsList;
  }

  public getSecuredCardsVariationA(): Record<string, unknown>[] {
    return SecuredCardsListVariationA;
  }
}

export default new CreditCardService();
