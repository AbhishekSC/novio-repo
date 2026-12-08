import CredilioApiService from 'App/Libraries/CredilioApi';
import Recommendation from 'App/Models/Recommendation';
import Mobile from 'App/Models/Mobile';
import { CreditCardSubProductEnum, ProductEnum } from 'Contracts/enums/ProductEnum';
import OfferBannerService, { BannerResponseType } from './OfferBannerService';
import { CreditCardMasterType, NotRecommendedListType } from 'Contracts/types/CreditCard';
import CustomerTimeline from 'App/Models/CustomerTimeline';
import { TimelineStatusEnum } from '../../contracts/enums/CustomerRegistration';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { RecommendationResponseType } from 'App/Libraries/CredilioApi/Recommendation';
import CustomerService from './CustomerService';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import type { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';

export type RecommendationDataType = {
  creditCard: {
    data: CreditCardMasterType[];
    unsecuredCardCount: number;
    noOfCards: number;
  };
  lenderIcons: string[];
  showBanner: boolean;
  banner?: BannerResponseType;
};

type ProcessedCreditCardRecommendationType = {
  creditCardMasterId: string;
  subProductId: CreditCardSubProductEnum;
  productCode: string;
};
class RecommendationService {
  private readonly yesNovioRecommendationVariantMapping: Record<string, SecuredCreditCardVariantEnum> = {
    YES_NOVIO_001: 'YES_NOVIO_ACE' as SecuredCreditCardVariantEnum,
    YES_NOVIO_002: 'YES_NOVIO_DUAL' as SecuredCreditCardVariantEnum,
  };

  /**
   * directly call this method when we only want to fetch reco without additional logic e.g slicing data and storing reco in timeline
   * if you want those things, then use getCreditCardRecommendationList
   **/
  public async getCreditCardRecommendation(customerMobile: Mobile): Promise<RecommendationDataType> {
    const customer = await CustomerService.getCustomer({ mobile: customerMobile });

    const [storedRecommendation] = await Recommendation.query()
      .where({ customerId: customer.id, productId: ProductEnum.CREDIT_CARD })
      .andWhereRaw(`${Recommendation.queryColumn('updatedAt')} BETWEEN NOW() - Interval '6 hours' AND NOW()`)
      .orderBy(Recommendation.queryColumn('updatedAt'), 'desc')
      .limit(1);

    let recommendation;

    if (!storedRecommendation) {
      const credilioRecommendation = await CredilioApiService.getRecommendation(customer.id, {
        mobile: customerMobile.mobile,
        pan: customer.pan,
        pincode: customer.pincode,
        netMonthlySalary: customer.netMonthlySalary,
        annualIncome: customer.netMonthlySalary,
        employmentType: customer.employmentType,
        source: CustomerLeadSourceTypeEnum.NOVIO_APP,
      });

      recommendation = credilioRecommendation;
    } else {
      recommendation = await CredilioApiService.getCreditCardMastersAndActiveLenders(
        customer.id,
        storedRecommendation.recommendation.list?.map((creditCardMaster) => creditCardMaster.creditCardMasterId),
      );
    }

    const { unsecuredCardCount, topCreditCards, showBanner, banner } = await this.processRecommendation(
      customerMobile,
      recommendation,
      !storedRecommendation,
    );

    return {
      creditCard: {
        data: topCreditCards,
        unsecuredCardCount,
        noOfCards: topCreditCards.length,
      },
      lenderIcons: [],
      showBanner,
      banner,
    };
  }

  public async getCreditCardRecommendationList({
    customerMobile,
    sliceCreditCard,
  }: {
    customerMobile: Mobile;
    sliceCreditCard: number;
  }): Promise<RecommendationDataType> {
    const recommendation = await this.getCreditCardRecommendation(customerMobile);

    const creditCards = recommendation.creditCard.data;
    const unsecuredCardCount = recommendation.creditCard.unsecuredCardCount;

    const topCreditCards =
      creditCards && creditCards.length
        ? creditCards.slice(0, sliceCreditCard).map((card) => {
            card.novioTag = card.novioTag || 'Best Credit Card Offers';
            return card;
          })
        : [];

    await CustomerTimeline.validateCreate({
      customerId: customerMobile.customerId,
      status: TimelineStatusEnum.CREDIT_CARD_RECOMMENDATION,
      meta: { creditCardList: topCreditCards.map((creditCard) => creditCard.id) },
    });

    return {
      creditCard: {
        data: topCreditCards,
        unsecuredCardCount,
        noOfCards: topCreditCards.length,
      },
      lenderIcons: recommendation.lenderIcons,
      showBanner: recommendation.showBanner,
      banner: recommendation.banner,
    };
  }

  public showSbmBanner(unsecuredCardCount = 0): boolean {
    // TODO: Please replace -1 to 0 when you want to enable SBM banner
    return unsecuredCardCount === -1;
  }

  private async processRecommendation(
    customerMobile: Mobile,
    recommendation: RecommendationResponseType,
    saveRecommendation: boolean,
  ): Promise<{
    unsecuredCardCount: number;
    topCreditCards: CreditCardMasterType[];
    showBanner: boolean;
    banner?: BannerResponseType;
  }> {
    let unsecuredCardCount = 0;
    let creditCards = recommendation.data?.creditCards;

    // TODO: remove RBL check once RBL_NOVIO CUG is done
    if (creditCards?.length) {
      creditCards = creditCards.filter((el) => el.id !== 'RBL_NOVIO_001');
    }

    const recommendationList: ProcessedCreditCardRecommendationType[] =
      creditCards?.map((card) => {
        if (card.subProductId !== CreditCardSubProductEnum.SECURE_CARD) {
          unsecuredCardCount++;
        }

        return {
          creditCardMasterId: card.id,
          subProductId: card.subProductId,
          productCode: card.productCode,
        };
      }) || [];

    await this.updateYesNovioVariantFromRecommendation(customerMobile.customerId, creditCards || []);

    if (saveRecommendation) {
      await this.storeOrUpdateCustomerRecommendation(customerMobile, recommendationList, {} as NotRecommendedListType);
    }

    let showBanner = false;
    let banner;

    if (this.showSbmBanner(unsecuredCardCount)) {
      await customerMobile.load('sbmCustomerDetail');
      if (!customerMobile.sbmCustomerDetail?.cardIssued) {
        const sbmBanner = await OfferBannerService.getBanner({
          type: OfferBannerTypeEnum.SBM_CARD,
          screen: CustomerScreenEnum.CUSTOMER_DASHBOARD,
        });
        if (sbmBanner?.length) {
          showBanner = true;
          banner = sbmBanner[0];
        }
      }
    }

    return {
      unsecuredCardCount,
      topCreditCards: creditCards && creditCards.length ? creditCards : [],
      showBanner,
      banner,
    };
  }

  private getYesNovioVariantByRecommendationId(recommendationId?: string): SecuredCreditCardVariantEnum | undefined {
    if (!recommendationId) {
      return undefined;
    }

    return this.yesNovioRecommendationVariantMapping[recommendationId];
  }

  private async updateYesNovioVariantFromRecommendation(
    customerId: number,
    creditCards: Pick<CreditCardMasterType, 'id'>[],
  ): Promise<void> {
    if (!creditCards.length) {
      return;
    }

    const matchedCard = creditCards.find((card) => this.getYesNovioVariantByRecommendationId(card.id));
    const creditCardVariant = this.getYesNovioVariantByRecommendationId(matchedCard?.id);

    if (!creditCardVariant) {
      return;
    }

    const yesBankCustomerDetail = await YesBankCustomerDetail.findOneBy({ customerId });
    if (!yesBankCustomerDetail || yesBankCustomerDetail.creditCardVariant === creditCardVariant) {
      return;
    }

    await YesBankCustomerDetail.validateUpdate(yesBankCustomerDetail.id, {
      creditCardVariant,
    });
  }

  public async updateYesNovioVariantFromStoredRecommendation(customerId: number): Promise<void> {
    const storedRecommendation = await Recommendation.query()
      .where({ customerId, productId: ProductEnum.CREDIT_CARD })
      .orderBy(Recommendation.queryColumn('updatedAt'), 'desc')
      .first();

    const creditCards =
      storedRecommendation?.recommendation.list?.map((card) => ({ id: card.creditCardMasterId })) || [];

    await this.updateYesNovioVariantFromRecommendation(customerId, creditCards);
  }

  private async storeOrUpdateCustomerRecommendation(
    customerMobile: Mobile,
    recommendationList: ProcessedCreditCardRecommendationType[],
    notRecommendedList: NotRecommendedListType,
  ): Promise<void> {
    const isRecommendation = await Recommendation.findOneBy({
      customerId: customerMobile.customerId,
      productId: ProductEnum.CREDIT_CARD,
    });

    if (isRecommendation) {
      await Recommendation.validateUpdate(isRecommendation.id, {
        recommendation: { list: recommendationList },
        notRecommendedList,
      });
    } else {
      await Recommendation.validateCreate({
        customerId: customerMobile.customerId,
        recommendation: { list: recommendationList },
        notRecommendedList,
        productId: ProductEnum.CREDIT_CARD,
      });
    }
  }

  public async removeCustomerRecommendation(customerId: number, productId: ProductEnum): Promise<void> {
    await CustomerService.getCustomer({ customerId });
    await Recommendation.deleteBy({ customerId, productId });
  }

  public async getEligibilityForYesNovio(customerMobile: Mobile): Promise<{
    creditCard: {
      data: CreditCardMasterType[];
      noOfCards: number;
    };
  }> {
    const customer = await CustomerService.getCustomer({ mobile: customerMobile });

    const [storedRecommendation] = await Recommendation.query()
      .where({ customerId: customer.id, productId: ProductEnum.CREDIT_CARD })
      .andWhereRaw(`${Recommendation.queryColumn('updatedAt')} BETWEEN NOW() - Interval '6 hours' AND NOW()`)
      .orderBy(Recommendation.queryColumn('updatedAt'), 'desc')
      .limit(1);

    let creditCards;
    if (!storedRecommendation) {
      const recommendation = await CredilioApiService.getRecommendation(customer.id, {
        mobile: customerMobile.mobile,
        pan: customer.pan,
        pincode: customer.pincode,
        netMonthlySalary: customer.netMonthlySalary,
        annualIncome: customer.netMonthlySalary,
        employmentType: customer.employmentType,
        cardId: 'YES_NOVIO_001',
        source: CustomerLeadSourceTypeEnum.NOVIO_APP,
      });

      creditCards = recommendation.data?.creditCards ?? [];
      const recommendationList =
        recommendation.data?.creditCards?.map((card) => ({
          creditCardMasterId: card.id,
          subProductId: card.subProductId,
          productCode: card.productCode,
        })) ?? [];
      const notRecommendedList = recommendation.data?.notRecommendedList ?? ({} as NotRecommendedListType);

      await this.storeOrUpdateCustomerRecommendation(customerMobile, recommendationList, notRecommendedList);
    } else {
      const recommendation = await CredilioApiService.getCreditCardMastersAndActiveLenders(
        customer.id,
        storedRecommendation.recommendation.list?.map((card) => card.creditCardMasterId),
      );
      creditCards = recommendation.data?.creditCards ?? [];
    }

    await this.updateYesNovioVariantFromRecommendation(customer.id, creditCards);

    return {
      creditCard: {
        data: creditCards,
        noOfCards: creditCards.length,
      },
    };
  }
}

export default new RecommendationService();
