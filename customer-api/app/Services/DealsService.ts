import BureauReport from 'App/Models/BureauReport';
import Mobile from 'App/Models/Mobile';
import { BureauAddress } from 'Contracts/types/Bureau';
import MtuzoService, {
  GetCardDataFromVariants,
  ProcessedOnlineDealsType,
  ProcessedOfflineDealsType,
  DealsDataType,
  BrandDataType,
} from 'App/Libraries/Mtuzo';
import Utils from 'App/Utils/Utils';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import CreditCardVariant from 'App/Models/CreditCardVariant';
import RecommendationService from './RecommendationService';
import { BrandLogos, TopBrands } from 'Contracts/constants/deals';
import { htmlToText } from 'html-to-text';
import _, { isEmpty } from 'lodash';
import { DealTypesEnum } from 'App/Libraries/Mtuzo/contract/enums';
import { NearbyDealDetailsDataType } from 'App/Libraries/Mtuzo/OfflineOfferDetail';
import { OnlineDealDetailsDataType } from 'App/Libraries/Mtuzo/OnlineOfferDetail';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { CityListResponseDataType } from 'App/Libraries/Mtuzo/CityList';
import { CreditCardNetworkEnum } from 'Contracts/enums/CreditCardNetworkEnum';
import { CustomerCreditCardResponseType } from 'Contracts/types/CustomerCreditCard';
import { CacheDurationEnum } from 'Contracts/enums/Cache';
import { BannerResponseType } from './OfferBannerService';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { defaultCreditCardVariantImage, defaultLenderBackgroundImage } from 'Contracts/constants/creditCard';
import Event from '@ioc:Adonis/Core/Event';
import CustomerCreditCardService from './CustomerCreditCardService';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { CreditCardMasterType } from 'Contracts/types/CreditCard';
import { CardsByBrandDataType } from 'App/Libraries/Mtuzo/CardsByBrand';
import CustomerService from './CustomerService';

type GetDealsRequestType = {
  latitude?: string;
  longitude?: string;
};

type FilteredDealDataType = Partial<{
  brands: string[];
  categories: string[];
  cards: string[];
  offerType: DealTypesEnum;
}>;

export type OnlineFilterDealRequestType = {
  filters: FilteredDealDataType;
};

export type OfflineFilterDealRequestType = {
  latitude: string;
  longitude: string;
  filters: FilteredDealDataType;
};

export type GetDealsResponseType = {
  noCardsAvailable?: boolean;
  noOfferAvailable?: boolean;
  cards?: {
    unverifiedCards?: CustomerCreditCardResponseType[];
    verifiedCards?: DealsDataType[];
  };
};

export type GetOnlineDealsResponseType = GetDealsResponseType & {
  data?: {
    categories: DealsDataType[];
    brands: BrandDataType[];
    totalOffersCount?: number;
  };
};

export type GetOfflineDealsResponseType = GetDealsResponseType & {
  data?: {
    categories: DealsDataType[];
    hotDeals: BrandDataType[];
    totalOffersCount?: number;
  };
};

export type DealListResponseType = {
  unverifiedCardsCount: number;
  data: CustomerOfferDataType[];
};

export type CustomerOfferDataType = {
  brandName: string;
  imageUrl: string;
  outletDistance: number;
  brandCode: string;
  offerCode: string;
  highlight: string;
  category: string;
  expiryDate: string;
  offerType: string;
  brandDisplayName: string;
  cardImages: { id: string; image: string; name: string }[];
  cards: string[];
  lenderIcons: string[];
};

export type SearchDealType = {
  brandName: string;
  category: string;
  imageUrl: string;
  brandDisplayName: string;
  filterKey: string;
};

export type DealDetailsCacheDataType = (
  | Omit<NearbyDealDetailsDataType, 'termsAndCondition' | 'offerDescription'>
  | Omit<OnlineDealDetailsDataType, 'termsAndCondition' | 'offerDescription'>
) & {
  termsAndCondition: string[];
  offerDescription: string[];
  cardImages: { id: string; image: string; name: string }[];
  highlight: string;
  brandDisplayName: string;
  offerCode: string;
  category: string;
};

export type DealDetailsType = {
  brandCode?: string;
  brandDisplayName?: string;
  maxSaving: number;
  cardWiseSavings: CalculateAndStoreDealDataType[];
  purchaseAmount: number;
  imageUrl: string;
  offerHeading: string;
  canEditSpendLimit: boolean;
};

export type DealsFiltersResponseType = {
  banner?: string;
  noFiltersAvailable?: boolean;
  data?: {
    categories: DealsFiltersDataType[];
    brands: DealsFiltersDataType[];
    cards?: DealsFiltersDataType[];
  };
};

type DealsFiltersDataType = {
  id: string;
  displayValue: string;
  image?: string;
};

export type GetCityListResponseType = Omit<CityListResponseDataType, 'id' | 'radius'>;

type CalculateAndStoreDealDataType = {
  id: string;
  image: string;
  name: string;
  showProjectedSaving: boolean;
  savings: { purchaseAmount: number; projectedSaving: number };
  offerCode: string;
  highlight: string;
};

export type DealDataType = {
  minSpend: number;
  maxSpend: number;
  maxDiscount: number;
  percentDiscount: number;
  fixedDiscountAmount: number;
  offerCode?: string;
};

export type DealsCacheEventPayload = {
  latitude?: string;
  longitude?: string;
  customerId: number;
};
type CreditCardVariantType = { creditCardVariantId: string; creditCardNetworkId?: string };

export type UnverifiedCardDataType = {
  id: number;
  image: string;
  name: string;
  screen: CustomerScreenEnum;
};

export type DealsRecommendationRequestType = {
  brandCode: string;
  maxSaving: number;
  brandDisplayName: string;
  purchaseAmountByUser?: number;
};

type DealsRecommendationDataType = Array<
  CreditCardMasterType & {
    dealTag: string;
    dealTagIcon: string;
    topBrands?: string[];
    displayTopBrands: boolean;
    cardCode?: string;
  }
>;

export type DealsRecommendationResponseType = {
  recommendation: DealsRecommendationDataType;
  showBanner: boolean;
  banner?: BannerResponseType;
};

export type RecommendationWithCardCodeType = Array<CreditCardMasterType & { cardCode: string }>;

export type GetCardDealsType = {
  [key: string]: DealDataType[];
};

export enum DealTagIconEnum {
  VERIFIED_CHECK = 'verified_check',
  COURSE_UP = 'course_up',
}

export class DealsService {
  private get defaultMaxSpendAmount(): number {
    return 5000;
  }

  public async getOnlineDeals(authUser: Mobile): Promise<GetOnlineDealsResponseType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    const unverifiedCards = await this.getUnverifiedCards(customerData.id);

    if (!creditCardVariantIds.length) {
      return {
        cards: { unverifiedCards },
        noOfferAvailable: true,
      };
    }
    const { totalCards, isRecommendation } = await this.getCardDataFromVariants(
      authUser,
      creditCardVariantIds,
      isRecommendedCards,
    );

    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);

    const { categoryDeals, brandDeals, cardDeals, totalOffersCount } = (await MtuzoService.getOnlineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
    })) as ProcessedOnlineDealsType;

    if (Utils.isEmptyObject(categoryDeals)) {
      return {
        noOfferAvailable: true,
        cards: { unverifiedCards },
      };
    }

    const dealsData = {
      data: {
        categories: categoryDeals,
        brands: brandDeals,
      },
      totalOffersCount,
      cards: { unverifiedCards, verifiedCards: !isRecommendation ? cardDeals : [] },
      noOfferAvailable: false,
    };

    return dealsData;
  }

  public async getOfflineDeals(
    authUser: Mobile,
    { latitude, longitude }: GetDealsRequestType,
  ): Promise<GetOfflineDealsResponseType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    const unverifiedCards = await this.getUnverifiedCards(customerData.id);

    if (!creditCardVariantIds.length) {
      return {
        cards: { unverifiedCards },
        noOfferAvailable: true,
      };
    }
    const { totalCards, isRecommendation } = await this.getCardDataFromVariants(
      authUser,
      creditCardVariantIds,
      isRecommendedCards,
    );

    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);

    const { categoryDeals, hotDeals, cardDeals, totalOffersCount } = (await MtuzoService.getOfflineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
      latitude,
      longitude,
    })) as ProcessedOfflineDealsType;

    if (Utils.isEmptyObject(categoryDeals)) {
      return {
        noOfferAvailable: true,
        cards: { unverifiedCards },
      };
    }

    const dealsData = {
      data: {
        categories: categoryDeals,
        hotDeals: hotDeals,
      },
      totalOffersCount,
      cards: { unverifiedCards, verifiedCards: !isRecommendation ? cardDeals : [] },
      noOfferAvailable: false,
    };

    return dealsData;
  }

  public async getBureauAddress(authUser: Mobile): Promise<BureauAddress[]> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const bureauReport = await BureauReport.findOneBy({ customerId: customerData.id });

    return bureauReport?.report?.addresses ?? [];
  }

  public async getOnlineFilters(
    authUser: Mobile,
    { filters }: OnlineFilterDealRequestType,
  ): Promise<DealsFiltersResponseType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    if (!creditCardVariantIds.length) {
      return { noFiltersAvailable: true };
    }

    const { totalCards } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, isRecommendedCards);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);

    const customerOffers = await MtuzoService.getOnlineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
    });

    if (!customerOffers) {
      return { noFiltersAvailable: true };
    }
    const filteredOffers = this.filterDeals(customerOffers.allOffers, filters as FilteredDealDataType);
    const { cards, categories, brands } = this.dealFilters(filteredOffers);

    return {
      data: {
        cards: !isRecommendedCards ? cards : undefined,
        categories,
        brands,
      },
    };
  }

  public async getOfflineFilters(
    authUser: Mobile,
    { latitude, longitude, filters }: OfflineFilterDealRequestType,
  ): Promise<DealsFiltersResponseType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    if (!creditCardVariantIds.length) {
      return { noFiltersAvailable: true };
    }

    const { totalCards } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, isRecommendedCards);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);

    const { latitude: defaultLatitude, longitude: defaultLongitude } = MtuzoService.defaultLatitudeLongitude;
    const customerOffers = await MtuzoService.getOfflineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
      latitude: latitude || defaultLatitude,
      longitude: longitude || defaultLongitude,
    });

    if (!customerOffers) {
      return { noFiltersAvailable: true };
    }
    const filteredOffers = this.filterDeals(customerOffers.allOffers, filters as FilteredDealDataType);
    const { cards, categories, brands } = this.dealFilters(filteredOffers);

    return {
      data: {
        cards: !isRecommendedCards ? cards : undefined,
        categories,
        brands,
      },
    };
  }

  private dealFilters(filteredOffers: CustomerOfferDataType[]): {
    categories: DealsFiltersDataType[];
    brands: DealsFiltersDataType[];
    cards?: DealsFiltersDataType[] | undefined;
  } {
    const categories = _.uniqBy(
      filteredOffers.map(({ category }) => ({ id: category, displayValue: category })),
      'id',
    );
    const brands = _.uniqBy(
      filteredOffers.map(({ brandName, brandDisplayName }) => ({ id: brandName, displayValue: brandDisplayName })),
      'id',
    );

    const cardOffers = _.flatMap(filteredOffers, (offer) =>
      offer.cardImages.map((card) => ({ id: card.id, displayValue: card.name, image: card.image })),
    );

    const groupedCardData = _.groupBy(cardOffers, 'id');
    const cards = _.map(groupedCardData, (cards, id) => ({
      id,
      displayValue: cards?.[0]?.displayValue,
      image: cards?.[0]?.image,
      count: cards?.length,
    }));

    return { categories, brands, cards };
  }

  public async getCustomerCardVariants(
    authUser: Mobile,
  ): Promise<{ creditCardVariantIds: CreditCardVariantType[]; isRecommendedCards: boolean }> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    let customerCreditCards: CreditCardVariantType[] = await CustomerCreditCard.query()
      .select('creditCardVariantId', 'creditCardNetworkId')
      .where({ customerId: customerData.id, isDeleted: false, isVerified: true });

    let isRecommendedCards = false;
    if (!customerCreditCards.length) {
      const recommendation = await RecommendationService.getCreditCardRecommendationList({
        customerMobile: authUser,
        sliceCreditCard: 3,
      });
      customerCreditCards = recommendation.creditCard.data.map((item) => ({ creditCardVariantId: item.id }));
      isRecommendedCards = true;
    }
    return { creditCardVariantIds: customerCreditCards, isRecommendedCards };
  }

  public async getCardDataFromVariants(
    authUser: Mobile,
    cardVariants: CreditCardVariantType[],
    isRecommendedCards = false,
  ): Promise<{ totalCards: GetCardDataFromVariants[]; isRecommendation: boolean }> {
    await CustomerService.getCustomer({ mobile: authUser });

    const creditCardVariantIds = cardVariants.map(({ creditCardVariantId }) => creditCardVariantId);

    const cardData = await CreditCardVariant.query()
      .select('cardCodes', 'image', 'id', 'name', 'lenderId')
      .whereIn('id', creditCardVariantIds)
      .whereNotNull('cardCodes')
      .preload('lender', (query) => {
        query.select('icon');
      });

    const cardVariantData: GetCardDataFromVariants[] = [];
    const cardHashMap = _.fromPairs(cardData.map((cardVariant) => [cardVariant.id, cardVariant]));

    if (isRecommendedCards) {
      for (const cardDetail of Object.values(cardHashMap)) {
        if (cardDetail?.cardCodes?.[_.camelCase(CreditCardNetworkEnum.VISA) as CreditCardNetworkEnum]) {
          const data = {
            ...cardDetail.toObject(),
            cardCode: cardDetail.cardCodes[_.camelCase(CreditCardNetworkEnum.VISA) as CreditCardNetworkEnum],
            id: `${cardDetail.id}_${CreditCardNetworkEnum.VISA}`,
            creditCardMasterId: cardDetail.id,
            image: cardDetail.image || defaultCreditCardVariantImage,
          };
          cardVariantData.push(_.omit(data, 'cardCodes') as unknown as GetCardDataFromVariants);
        } else if (!isEmpty(cardDetail.cardCodes)) {
          const [network, cardCode] = Object.entries(cardDetail.cardCodes)[0];
          const data = {
            ...cardDetail.toObject(),
            cardCode,
            id: `${cardDetail.id}_${network}`,
            creditCardMasterId: cardDetail.id,
            image: cardDetail.image || defaultCreditCardVariantImage,
          };
          cardVariantData.push(_.omit(data, 'cardCodes') as unknown as GetCardDataFromVariants);
        }
      }
    } else {
      cardVariants.forEach((card) => {
        const cardDetail = cardHashMap[card.creditCardVariantId];
        if (cardDetail?.cardCodes[_.camelCase(card.creditCardNetworkId) as CreditCardNetworkEnum]) {
          const data = {
            ...cardDetail.toObject(),
            cardCode: cardDetail.cardCodes[_.camelCase(card.creditCardNetworkId) as CreditCardNetworkEnum],
            id: `${cardDetail.id}_${card.creditCardNetworkId}`,
            image: cardDetail.image || defaultCreditCardVariantImage,
          };
          cardVariantData.push(_.omit(data, 'cardCodes') as GetCardDataFromVariants);
        }
      });
    }

    if (!isRecommendedCards && !cardVariantData.length) {
      const recommendation = await RecommendationService.getCreditCardRecommendationList({
        customerMobile: authUser,
        sliceCreditCard: 3,
      });
      const customerCreditCards = recommendation.creditCard.data.map((item) => ({ creditCardVariantId: item.id }));
      isRecommendedCards = true;
      return this.getCardDataFromVariants(authUser, customerCreditCards, isRecommendedCards);
    }
    return { totalCards: cardVariantData, isRecommendation: isRecommendedCards };
  }

  private async getUnverifiedCards(customerId: number): Promise<CustomerCreditCardResponseType[]> {
    const customerCreditCards = await CustomerCreditCard.query()
      .where({ customerId })
      .andWhere({ customerId, isDeleted: false, isVerified: false })
      .preload('lender');

    const data = [];
    for (const customerCreditCard of customerCreditCards) {
      if (customerCreditCard.creditCardVariantId) {
        await customerCreditCard.load('creditCardVariant');
      }
      const cardDetail = {
        lenderId: customerCreditCard.lenderId,
        lenderName: customerCreditCard.lender.name,
        lenderLogo: customerCreditCard.lender.logo,
        lenderIcon: customerCreditCard.lender.icon,
        customerCreditCardId: customerCreditCard.id,
        creditCardVariantId: customerCreditCard?.creditCardVariantId ?? null,
        creditCardVariantName: customerCreditCard?.creditCardVariant?.name ?? null,
        creditCardVariantSavings: customerCreditCard?.creditCardVariant?.savings ?? null,
        lenderBackgroundImage: customerCreditCard.lender?.backgroundImage ?? defaultLenderBackgroundImage,
        isVerified: customerCreditCard.isVerified,
        action: {
          screen: CustomerCreditCardService.getScreenForCustomerCreditCard(customerCreditCard),
          disableBackOnCardVariantSelection: true,
        },
      };

      data.push(cardDetail);
    }
    return data;
  }

  public async getOnlineFilteredDeals(
    authUser: Mobile,
    filterData: OnlineFilterDealRequestType,
  ): Promise<DealListResponseType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    const { totalCards } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, isRecommendedCards);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);
    const unverifiedCards = await this.getUnverifiedCards(customerData.id);
    const unverifiedCardsCount = unverifiedCards.length;
    const customerOffers = await MtuzoService.getOnlineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
    });

    if (!customerOffers) {
      return { unverifiedCardsCount, data: [] };
    }
    const filteredOffers = this.filterDeals(customerOffers.allOffers, {
      ...filterData,
      offerType: DealTypesEnum.ONLINE,
    } as FilteredDealDataType);
    return { unverifiedCardsCount, data: _.shuffle(filteredOffers) };
  }

  public async getOfflineFilteredDeals(
    authUser: Mobile,
    filterData: OfflineFilterDealRequestType,
  ): Promise<DealListResponseType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { latitude: defaultLatitude, longitude: defaultLongitude } = MtuzoService.defaultLatitudeLongitude;

    const { latitude = defaultLatitude, longitude = defaultLongitude, ...filters } = filterData;

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    const { totalCards } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, isRecommendedCards);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);
    const unverifiedCards = await this.getUnverifiedCards(customerData.id);
    const unverifiedCardsCount = unverifiedCards.length;
    const customerOffers = await MtuzoService.getOfflineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
      latitude,
      longitude,
    });

    if (!customerOffers) {
      return { unverifiedCardsCount, data: [] };
    }
    const filteredOffers = this.filterDeals(customerOffers.allOffers, filters as FilteredDealDataType);
    return { unverifiedCardsCount, data: _.shuffle(filteredOffers) };
  }

  private filterDeals(allOffers: CustomerOfferDataType[], filter: FilteredDealDataType): CustomerOfferDataType[] {
    if (Utils.isEmptyObject(filter)) {
      return allOffers;
    }

    const brandsFilter = _.fromPairs(filter?.brands?.map((brand) => [brand, brand]));
    const categoriesFilter = _.fromPairs(filter?.categories?.map((category) => [category, category]));
    const cardsFilter = _.fromPairs(filter?.cards?.map((card) => [card, card]));

    return allOffers
      .map((offerData) => offerData)
      .filter(
        (offer) =>
          (!filter.brands || brandsFilter[offer.brandName]) &&
          (!filter.categories || categoriesFilter[offer.category]) &&
          (!filter.cards || _.some(offer.cards, (card) => cardsFilter[card])),
      );
  }

  public async getDealDetails(
    authUser: Mobile,
    brandCode: string,
    latitude: string,
    longitude: string,
  ): Promise<DealDetailsType | null> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    const { totalCards } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, isRecommendedCards);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);

    const { latitude: defaultLatitude, longitude: defaultLongitude } = MtuzoService.defaultLatitudeLongitude;
    const onlineOffers = await MtuzoService.getOnlineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
    });
    const offlineOffers = await MtuzoService.getOfflineDeals({
      customerId: customerData.id,
      latitude: latitude || defaultLatitude,
      longitude: longitude || defaultLongitude,
      cardCodesToFetchOffers,
    });

    const allOffers = _.concat(onlineOffers?.allOffers || [], offlineOffers?.allOffers || []);

    if (!allOffers.length) {
      return null;
    }

    const offers = allOffers.filter((offer) => offer.brandCode === brandCode);

    if (!offers.length) {
      return null;
    }
    const cardSavings = await this.processDealDetailsAndCache({
      offers,
      customerId: customerData.id,
      latitude: offlineOffers?.latitude || defaultLatitude,
      longitude: offlineOffers?.longitude || defaultLongitude,
      brandCode,
    });

    const [{ brandDisplayName, imageUrl }] = offers;

    const cardWiseSavings = cardSavings.sort((a, b) => b.savings.projectedSaving - a.savings.projectedSaving);

    const maxSaving = cardWiseSavings?.[0]?.savings?.projectedSaving;

    return {
      brandCode,
      imageUrl,
      brandDisplayName,
      maxSaving,
      purchaseAmount: cardWiseSavings?.[0]?.savings?.purchaseAmount,
      cardWiseSavings,
      canEditSpendLimit: !!maxSaving,
      offerHeading: maxSaving
        ? `Save Upto ${maxSaving} on ${brandDisplayName} on spend of`
        : `Save on ${brandDisplayName}`,
    };
  }

  private async processDealDetailsAndCache({
    offers,
    customerId,
    latitude,
    longitude,
    brandCode,
  }: {
    offers: CustomerOfferDataType[];
    customerId: number;
    latitude: string;
    longitude: string;
    brandCode: string;
  }): Promise<CalculateAndStoreDealDataType[]> {
    const fetchOfferDetails: { [key: string]: DealDetailsCacheDataType } = {};
    const cardSavings = [];
    const offersData = {};

    for (let i = 0; i < offers.length; i++) {
      const offer = offers[i];
      const { brandCode, offerType, offerCode, cardImages, highlight, category } = offer;
      const offerDetail = await this.fetchDealDetail({
        customerId,
        offerType,
        offerCode,
        brandCode,
        latitude,
        longitude,
      });

      if (!offerDetail) {
        continue;
      }

      const termsAndCondition = this.convertHtmlToText(offerDetail.termsAndCondition);
      const offerDescription = this.convertHtmlToText(offerDetail.offerDescription);
      const brandDisplayName = _.startCase(offerDetail.brandName.split(/\.com|\.in/i)[0].toLowerCase());
      const cardWiseOffers = this.calculateAndStoreDealData({
        highlight,
        offerCode,
        cardImages,
        offerData: offerDetail.offerData as DealDataType,
      });

      cardSavings.push(...cardWiseOffers);

      fetchOfferDetails[offerCode] = {
        ...offerDetail,
        offerCode,
        cardImages,
        highlight,
        termsAndCondition,
        offerDescription,
        brandDisplayName,
        category,
      } as DealDetailsCacheDataType;

      Object.assign(offersData, { brandCode, brandDisplayName });
    }

    await Cache.tags('offerDetails').put(
      MtuzoService.getDealDetailsKey(customerId, brandCode),
      fetchOfferDetails,
      CacheDurationEnum.ONE_HOUR,
    );

    return cardSavings;
  }

  public calculateAndStoreDealData({
    highlight,
    offerCode,
    cardImages,
    offerData,
    purchaseAmount,
  }: {
    highlight: string;
    offerCode: string;
    cardImages: { id: string; image: string; name: string }[];
    offerData: DealDataType;
    purchaseAmount?: number;
  }): CalculateAndStoreDealDataType[] {
    const { showProjectedSaving, spendLessThanMinAmount, ...calculateDealData } = this.calculateDealData(
      offerData,
      purchaseAmount,
    );

    if (spendLessThanMinAmount) {
      throw new UnProcessableException(`Please enter purchase amount greater than ${calculateDealData.purchaseAmount}`);
    }

    return cardImages.map((card) => ({
      ...card,
      showProjectedSaving,
      savings: calculateDealData,
      offerCode,
      highlight,
    }));
  }

  private calculateDealData(
    offerData: DealDataType,
    purchaseAmountByUser?: number,
  ): {
    purchaseAmount: number;
    projectedSaving: number;
    showProjectedSaving: boolean;
    spendLessThanMinAmount: boolean;
  } {
    const { maxSpend, maxDiscount, percentDiscount, fixedDiscountAmount, minSpend } = offerData;
    const maxDiscountParsed = Number(maxDiscount);
    const discountPercentParsed = Number(percentDiscount);
    const fixedDiscountAmountParsed = Number(fixedDiscountAmount);
    const minSpendParsed = Number(minSpend);
    const maxSpendParsed = Number(maxSpend);

    let calculatedPurchaseAmount = minSpendParsed
      ? minSpendParsed
      : maxSpendParsed
      ? maxSpendParsed
      : this.defaultMaxSpendAmount;

    if (purchaseAmountByUser && purchaseAmountByUser < calculatedPurchaseAmount) {
      return {
        spendLessThanMinAmount: true,
        purchaseAmount: calculatedPurchaseAmount,
        projectedSaving: 0,
        showProjectedSaving: false,
      };
    }
    calculatedPurchaseAmount = Math.floor(purchaseAmountByUser ? purchaseAmountByUser : calculatedPurchaseAmount);

    const calculatedDiscountAmountPercent = (calculatedPurchaseAmount * discountPercentParsed) / 100;

    const minDiscountAmountCalculated =
      calculatedDiscountAmountPercent && maxDiscountParsed
        ? Math.min(maxDiscountParsed, calculatedDiscountAmountPercent)
        : calculatedDiscountAmountPercent || maxDiscountParsed;

    const projectedSaving = Math.floor(
      fixedDiscountAmountParsed ? fixedDiscountAmountParsed : minDiscountAmountCalculated,
    );
    const showProjectedSaving =
      projectedSaving > 0 && (minSpendParsed || maxSpendParsed)
        ? true
        : projectedSaving === 0
        ? false
        : calculatedPurchaseAmount > projectedSaving;

    return {
      spendLessThanMinAmount: false,
      purchaseAmount: calculatedPurchaseAmount,
      projectedSaving,
      showProjectedSaving,
    };
  }

  private async fetchDealDetail({
    customerId,
    offerType,
    offerCode,
    brandCode,
    latitude,
    longitude,
  }: {
    customerId: number;
    offerType: string;
    offerCode: string;
    brandCode: string;
    latitude: string;
    longitude: string;
  }): Promise<OnlineDealDetailsDataType | NearbyDealDetailsDataType> {
    if (offerType.toLowerCase() === DealTypesEnum.ONLINE.toLowerCase()) {
      const onlineOfferDetails = await MtuzoService.getOnlineDealDetail({ brandCode, offerCode }, customerId);
      return onlineOfferDetails?.response as OnlineDealDetailsDataType;
    }
    const offlineOfferDetail = await MtuzoService.getOfflineDealDetail(
      { outletCode: brandCode, offerCode, latitude, longitude },
      customerId,
    );
    return offlineOfferDetail?.response as NearbyDealDetailsDataType;
  }

  private convertHtmlToText(htmlString: string): string[] {
    return htmlToText(htmlString.toLocaleString(), {
      wordwrap: false,
    })
      .split('\n')
      .filter((item) => item.trim() !== '');
  }

  public async searchOnlineDeals(authUser: Mobile, term: string): Promise<SearchDealType[]> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    if (!term) {
      throw new UnProcessableException('Please provide a term');
    }

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    const { totalCards } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, isRecommendedCards);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);
    const customerOffers = await MtuzoService.getOnlineDeals({ customerId: customerData.id, cardCodesToFetchOffers });
    if (!customerOffers) {
      return [];
    }
    return this.getDealBasedOnSearch(customerOffers.allOffers, term);
  }

  public async searchOfflineDeals(
    authUser: Mobile,
    { latitude, longitude, term }: { latitude: string; longitude: string; term: string },
  ): Promise<SearchDealType[]> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    if (!term) {
      throw new UnProcessableException('Please provide a term');
    }

    const { creditCardVariantIds, isRecommendedCards } = await this.getCustomerCardVariants(authUser);
    const { totalCards } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, isRecommendedCards);
    const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);
    const customerOffers = await MtuzoService.getOfflineDeals({
      customerId: customerData.id,
      cardCodesToFetchOffers,
      latitude,
      longitude,
    });
    if (!customerOffers) {
      return [];
    }
    return this.getDealBasedOnSearch(customerOffers.allOffers, term);
  }

  private getDealBasedOnSearch(allOffers: CustomerOfferDataType[], term: string): SearchDealType[] {
    return allOffers.reduce((filteredOffers: SearchDealType[], offer) => {
      term = term.toLowerCase();
      const filterKey = offer.brandName.toLowerCase().includes(term)
        ? 'brandName'
        : offer.category.toLowerCase().includes(term)
        ? 'category'
        : undefined;

      if (filterKey) {
        filteredOffers.push({
          brandName: offer.brandName,
          category: offer.category,
          imageUrl: offer.imageUrl,
          brandDisplayName: offer.brandDisplayName,
          filterKey: filterKey,
        });
      }
      return filteredOffers;
    }, []);
  }

  public async getCities(authUser: Mobile, term: string): Promise<GetCityListResponseType[]> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    if (!term) {
      throw new UnProcessableException('Please provide a city name');
    }

    const cityListData = await MtuzoService.getCities(customerData.id);

    const filteredCities = [];
    for (const cityData of cityListData) {
      if (cityData.city.toLowerCase().includes(term.toLowerCase())) {
        const cityDetails = _.omit(cityData, 'id', 'radius');
        filteredCities.push(cityDetails);
      }
    }
    return filteredCities;
  }

  public async getCardWiseOnlineDealCount(
    authUser: Mobile,
    customerCards: CustomerCreditCardResponseType[],
  ): Promise<CustomerCreditCardResponseType[]> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const customerCardVariants = customerCards.map(({ creditCardVariantId, creditCardNetworkId }) => ({
      creditCardVariantId,
      creditCardNetworkId,
    }));
    const { totalCards } = await this.getCardDataFromVariants(
      authUser,
      customerCardVariants as CreditCardVariantType[],
    );

    const cardWiseOffers = await MtuzoService.getCardWiseDeals(customerData.id, totalCards);
    const cardWiseOfferCounts = _.mapValues(cardWiseOffers, (offers) => offers.length);

    return customerCards.map((card) => {
      const { creditCardVariantId, creditCardNetworkId } = card;
      const dealCardId = `${creditCardVariantId}_${creditCardNetworkId}`;
      const offerCount = creditCardVariantId && cardWiseOfferCounts[dealCardId] ? cardWiseOfferCounts[dealCardId] : 0;
      const logoCount = !offerCount || offerCount > 3 ? 4 : offerCount;
      const brandLogos = _.sampleSize(BrandLogos, logoCount);
      return { ...card, offerCount, brandLogos, dealCardId };
    });
  }

  public async getCalculatedDealDiscount(
    authUser: Mobile,
    { brandCode, purchaseAmount }: { brandCode: string; purchaseAmount?: number },
  ): Promise<DealDetailsType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const offerData = (await Cache.viaStorage(Utils.cacheStorage()).get(
      MtuzoService.getDealDetailsKey(customerData.id, brandCode),
    )) as {
      [key: string]: DealDetailsCacheDataType;
    };
    if (!offerData) {
      throw new UnProcessableException('Kindly Refresh the page');
    }
    const cardSavings = [];
    for (const offer of Object.values(offerData)) {
      const { cardImages, offerData, highlight, offerCode } = offer;

      const cardWiseOffers = this.calculateAndStoreDealData({
        highlight,
        offerCode,
        cardImages,
        offerData: offerData as DealDataType,
        purchaseAmount,
      });

      cardSavings.push(...cardWiseOffers);
    }
    const [{ brandDisplayName, imageUrl }] = Object.values(offerData);
    const cardWiseSavings = cardSavings.sort((a, b) => b.savings.projectedSaving - a.savings.projectedSaving);

    const maxSaving = cardWiseSavings?.[0]?.savings?.projectedSaving;

    return {
      brandCode,
      imageUrl,
      brandDisplayName,
      maxSaving,
      purchaseAmount: cardWiseSavings?.[0]?.savings?.purchaseAmount,
      cardWiseSavings,
      canEditSpendLimit: !!maxSaving,
      offerHeading: maxSaving
        ? `Save Upto ${maxSaving} on ${brandDisplayName} on spend of`
        : `Save on ${brandDisplayName}`,
    };
  }

  public async fetchLatestDeals(authUser: Mobile, { latitude, longitude }: GetDealsRequestType): Promise<void> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    Event.emit('cache:mtuzo-deals', { latitude, longitude, customerId: customerData.id });
  }

  public async getDealDescription(
    authUser: Mobile,
    { brandCode, offerCode }: { brandCode: string; offerCode: string },
  ): Promise<Partial<DealDetailsCacheDataType>> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const offerData = (await Cache.viaStorage(Utils.cacheStorage()).get(
      MtuzoService.getDealDetailsKey(customerData.id, brandCode),
    )) as {
      [key: string]: DealDetailsCacheDataType;
    };
    if (!offerData || !offerData[offerCode]) {
      throw new UnProcessableException('Kindly Refresh the page');
    }

    return _.omit(offerData[offerCode], 'cardImages', 'offerData');
  }

  public async getDealsRecommendation(
    authUser: Mobile,
    { brandCode, maxSaving, brandDisplayName, purchaseAmountByUser }: DealsRecommendationRequestType,
  ): Promise<DealsRecommendationResponseType> {
    const customerData = await CustomerService.getCustomer({ mobile: authUser });

    const { creditCard, showBanner, banner } = await RecommendationService.getCreditCardRecommendation(authUser);

    if (!creditCard.noOfCards) {
      return {
        recommendation: [],
        showBanner: showBanner,
        banner: banner,
      };
    }

    const recommendationCreditCards = await this.addDealsDataInCards(authUser, creditCard.data);

    const customerCreditCards = await CustomerCreditCard.query()
      .select('creditCardVariantId', 'creditCardNetworkId')
      .where({ customerId: customerData.id, isDeleted: false, isVerified: true });

    const { totalCards: creditCardData } = await this.getCardDataFromVariants(authUser, customerCreditCards);
    const cardCodes = creditCardData.map(({ cardCode }) => cardCode);

    const cardsByBrand = await MtuzoService.getCardsByBrand(customerData.id, { brandCode, cardCodes });

    if (!cardsByBrand?.response?.length) {
      return {
        recommendation: await this.addTopBrandsInCards(customerData.id, recommendationCreditCards),
        showBanner,
        banner,
      };
    }

    const cardOffers = this.getCardDeals(cardsByBrand.response);

    let existingOffers: CalculateAndStoreDealDataType[] = [];
    try {
      const { cardWiseSavings } = await this.getCalculatedDealDiscount(authUser, { brandCode });
      existingOffers = cardWiseSavings;
    } catch (e) {}
    const existingOfferCodes = existingOffers.map((offer) => offer.offerCode);

    const updatedRecommendations: DealsRecommendationDataType = [];

    for (const card of recommendationCreditCards) {
      if (card.cardCode && cardOffers[card.cardCode]) {
        const offers = cardOffers[card.cardCode];
        let temp = 0;
        for (const offer of offers) {
          if (offer?.offerCode && !existingOfferCodes.includes(offer.offerCode)) {
            const { projectedSaving, spendLessThanMinAmount } = this.calculateDealData(offer, purchaseAmountByUser);
            temp =
              !spendLessThanMinAmount && projectedSaving && projectedSaving > maxSaving && projectedSaving > temp
                ? projectedSaving
                : temp;
          }
        }
        if (temp) {
          updatedRecommendations.push({
            ...card,
            dealTag: `Save ₹${temp} at ${brandDisplayName}`,
            dealTagIcon: DealTagIconEnum.VERIFIED_CHECK,
          });
        }
      }
    }

    return {
      recommendation: updatedRecommendations.length
        ? await this.addTopBrandsInCards(customerData.id, updatedRecommendations)
        : await this.addTopBrandsInCards(customerData.id, recommendationCreditCards),
      showBanner,
      banner,
    };
  }

  private async addDealsDataInCards(
    authUser: Mobile,
    creditCards: CreditCardMasterType[],
  ): Promise<DealsRecommendationDataType> {
    const cardAndCodeMapping: { [key: string]: string } = {};

    const creditCardVariantIds = creditCards.map(({ id }) => ({
      creditCardVariantId: id,
    }));
    const { totalCards: cardCodeData } = await this.getCardDataFromVariants(authUser, creditCardVariantIds, true);

    for (const card of cardCodeData) {
      if (card.creditCardMasterId && card.cardCode) {
        cardAndCodeMapping[card.creditCardMasterId] = card.cardCode;
      }
    }

    return creditCards.map((card) => ({
      ...card,
      dealTag: `${card.appliedCount ?? 0} applied for this card recently`,
      dealTagIcon: DealTagIconEnum.COURSE_UP,
      displayTopBrands: false,
      cardCode: cardAndCodeMapping[card.id],
    }));
  }

  private async addTopBrandsInCards(
    customerId: number,
    cards: DealsRecommendationDataType,
  ): Promise<DealsRecommendationDataType> {
    const slicedCards = cards.slice(0, 5);
    const cardCodes = slicedCards.filter((card) => card.cardCode).map((card) => card.cardCode) as string[];

    const cardOffers = await MtuzoService.getOnlineDealsGroupedByCards(customerId, cardCodes);

    return slicedCards.map((card) => {
      let topBrands: string[] = [];

      if (card.cardCode && cardOffers[card.cardCode]) {
        const allOffers = cardOffers[card.cardCode].map((brandData) => {
          const topBrandOrder =
            TopBrands.find(
              (topBrandData) => topBrandData.id.toUpperCase() === brandData?.brandDisplayName?.toUpperCase(),
            )?.order || Infinity;
          return { ...brandData, order: topBrandOrder };
        });

        topBrands = allOffers
          .sort((a, b) => a.order - b.order)
          .slice(0, MtuzoService.totalTopBrandsToShow)
          .map((offer) => offer.imageUrl);
      }

      return {
        ...card,
        topBrands,
        displayTopBrands: !!topBrands.length,
      };
    });
  }

  public getCardDeals(cardsByBrand: CardsByBrandDataType[]): GetCardDealsType {
    const cardOffers: GetCardDealsType = {};

    for (const card of cardsByBrand) {
      const offers: DealDataType[] = [];
      for (const offer of card.offersMeta.offers as { offercode: string; offerData: DealDataType }[]) {
        offers.push({
          minSpend: offer.offerData.minSpend,
          maxSpend: offer.offerData.maxSpend,
          maxDiscount: offer.offerData.maxDiscount,
          percentDiscount: offer.offerData.percentDiscount,
          fixedDiscountAmount: offer.offerData.fixedDiscountAmount,
          offerCode: offer.offercode,
        });
      }
      cardOffers[card.cardCode] = offers;
    }
    return cardOffers;
  }

  public async shareDeal(
    authUser: Mobile,
    { brandCode, offerCode }: { brandCode: string; offerCode: string },
  ): Promise<{ shareableText: string; shareableTextHTML: string }> {
    await CustomerService.getCustomer({ mobile: authUser });
    const offer = await this.getDealDescription(authUser, { offerCode, brandCode });
    const shareableText = this.getLinkText(offer);
    const shareableTextHTML = this.getLinkTextHtml(offer);
    return { shareableText, shareableTextHTML };
  }

  public getLinkText(offer: Partial<DealDetailsCacheDataType>): string {
    return `Hey You!\n\n A rewarding experience awaits…\n\nnovio has a new ${offer.category} offer just for you!\n\nGet ${offer.highlight} on your next purchase from ${offer.brandName}.\n\ncheck out the offer here: ${Utils.getAppBaseUrl}/home \n\nExplore novio`;
  }

  public getLinkTextHtml(offer: Partial<DealDetailsCacheDataType>): string {
    return `Hey You!\n\n A rewarding experience awaits…\n\nnovio has a new ${offer.category} offer just for you!\n\nGet ${offer.highlight} on your next purchase from ${offer.brandName}.\n\ncheck out the offer here: <a href="${Utils.getAppBaseUrl}/home">${Utils.getAppBaseUrl}/home</a> \n\nExplore novio`;
  }
}

export default new DealsService();
