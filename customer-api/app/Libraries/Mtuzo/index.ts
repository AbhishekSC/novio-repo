import OffersNearMe, { OffersNearMeRequestType, OffersNearMeResponseType } from './OffersNearMe';
import OnlineOffers, { OnlineOfferRequestType, OnlineOffersResponseType } from './OnlineOffers';
import OnlineOfferDetail, { OnlineOfferDetailRequestType, OnlineOfferDetailResponseType } from './OnlineOfferDetail';
import OfflineOfferDetail, { OfflineOfferDetailRequestType, OfflineResponeType } from './OfflineOfferDetail';
import CityList, { CityListResponseDataType, CityListRequsetType, CityListResponseType } from './CityList';
import { MtuzoAction, MtuzoStepEnum, MzutoApiStatusEnum, DealTypesEnum } from './contract/enums';
import MtuzoRequestResponseLog from 'App/Models/MtuzoRequestResponseLog';
import Env from '@ioc:Adonis/Core/Env';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import _ from 'lodash';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import Event from '@ioc:Adonis/Core/Event';
import { ExternalPartnerNameEnum } from 'App/Queues/ExternalPartnerApiQueue';
import CardsByBrand, { CardsByBrandResponseType } from './CardsByBrand';
import { TopBrands, categoryImageMap } from 'Contracts/constants/deals';
import CreditCardVariant from 'App/Models/CreditCardVariant';
import { defaultCreditCardVariantImage } from 'Contracts/constants/creditCard';
import { CategoryEnum } from 'Contracts/enums/Category';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { MtuzoErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import Utils from 'App/Utils/Utils';

export type CardDataType = {
  cardCode: string;
  image: string;
  id: string;
  name: string;
  lenderId: string;
  lender: { icon: string };
};

export type GetCardDataFromVariants = CardDataType & { creditCardMasterId?: string };

export type MtuzoDealsDataType = {
  id?: string;
  brandName: string;
  brandUrl?: string;
  outletDistance: number;
  imageUrl: string;
  brandCode?: string;
  offerCode: string;
  highlight: string;
  cardCodes: string[];
  category: string;
  expiryDate?: string;
  offerType?: string;
  validOnCards?: CardDataType[];
  brandDisplayName?: string;
  outletCode?: string;
  lenderIcon?: string;
};

export type DealsDataType = {
  id: string;
  displayValue: string;
  image: string;
  distance?: number;
  offerCount?: number;
  action?: CustomerScreenEnum;
};

export type CustomerDealDataType = {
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

export type BrandDataType = DealsDataType & { brandCode: string };

export type OnlineDealsByCardsType = {
  [cardCode: string]: MtuzoDealsDataType[];
};

export type DealsGroupDataType = {
  id: string;
  displayValue: string;
  image?: string;
  offer: MtuzoDealsDataType[];
};

export type BrandDealsDataType = Omit<DealsGroupDataType, 'offer'> & { offer: MtuzoDealsDataType };

export type OnlineDealsGroupDataType = {
  cardDeals: { [creditCardMasterId: string]: DealsGroupDataType };
  brandDeals: { [brandName: string]: BrandDealsDataType };
  categoryDeals: { [categoryName: string]: DealsGroupDataType };
  offerTypeDeals: { [offerType: string]: DealsGroupDataType };
  cardCodes: string[];
};

export type ProcessedOnlineDealsType = {
  categoryDeals: DealsDataType[];
  cardDeals: DealsDataType[];
  brandDeals: BrandDataType[];
  hotDeals: BrandDataType[];
  totalOffersCount: number;
  allOffers: CustomerDealDataType[];
};

type LocationType = {
  latitude: string;
  longitude: string;
};

export type OfflineDealsGroupDataType = OnlineDealsGroupDataType & LocationType;

export type ProcessedOfflineDealsType = ProcessedOnlineDealsType & LocationType;

class MtuzoService {
  private get maxDealPerCard(): number {
    return Env.get('MAX_DEALS_PER_CARD');
  }

  private get maxDistanceDifferenceInDeals(): number {
    return Env.get('DEALS_MAX_DISTANCE_DIFFERENCE');
  }

  public get defaultLatitudeLongitude(): { latitude: string; longitude: string } {
    return {
      latitude: '19.076121',
      longitude: '72.877353',
    };
  }

  public get totalTopBrandsToShow(): number {
    return 10;
  }

  private getOnlineDealsKey(customerId: number): string {
    return `DEALS_ALL_ONLINE_OFFERS_CUSTOMER_${customerId}`;
  }

  private getOfflineDealsKey(customerId: number): string {
    return `DEALS_ALL_OFFLINE_OFFERS_CUSTOMER_${customerId}`;
  }

  private getOnlineCardDealsKey(cardCode: string): string {
    return `DEALS_ONLINE_OFFERS_CARD_CODE_${cardCode}`;
  }

  public getDealDetailsKey(customerId: number, brandCode: string): string {
    return `DEALS_ONLINE_OFFER_DETAIL_CUSTOMER_${customerId}_BRAND_CODE_${brandCode}`;
  }

  private async getDealsNearby(
    {
      latitude,
      longitude,
      startId,
      count,
      cardCodes,
    }: { latitude: string; longitude: string; startId: number; count: number; cardCodes: string[] },
    customerId: number,
  ): Promise<OffersNearMeResponseType | null> {
    const action = MtuzoAction.OFFERS_NEAR_ME;
    const step = MtuzoStepEnum.OFFERS_NEAR_ME;
    const request: OffersNearMeRequestType = { action, latitude, longitude, startId, count, cardCodes };
    try {
      const offersNearMe = new OffersNearMe();
      const offersNearMeResponse = await offersNearMe.call(request);
      const mtuzoRequestResponseLog = await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...offersNearMeResponse,
        status: offersNearMeResponse?.response?.success ? MzutoApiStatusEnum.SUCCESS : MzutoApiStatusEnum.FAILED,
      });
      Event.emit('external-partner:api-log', {
        request: request,
        response: offersNearMeResponse.response,
        partnerName: ExternalPartnerNameEnum.MTUZO,
        step: step,
        requestResponseLogId: mtuzoRequestResponseLog.id,
      });

      if (!offersNearMeResponse || !offersNearMeResponse?.response?.success) {
        this.logMtuzoError(offersNearMeResponse?.response?.message);
      }

      return offersNearMeResponse.response as OffersNearMeResponseType;
    } catch (error) {
      await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        errorDetails: error,
        status: MzutoApiStatusEnum.FAILED,
      });

      this.logMtuzoError(error);
      return null;
    }
  }

  private async fetchOnlineDeals(
    { startId, count, cardCodes }: { startId: number; count: number; cardCodes: Array<string> },
    customerId: number,
  ): Promise<OnlineOffersResponseType | null> {
    const action = MtuzoAction.ONLINE_OFFERS;
    const step = MtuzoStepEnum.ONLINE_OFFERS;
    const request: OnlineOfferRequestType = { action, startId, count, cardCodes };
    try {
      const onlineOffers = new OnlineOffers();
      const onlineOffersResponse = await onlineOffers.call(request);
      const mtuzoRequestResponseLog = await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...onlineOffersResponse,
        status: onlineOffersResponse?.response?.success ? MzutoApiStatusEnum.SUCCESS : MzutoApiStatusEnum.FAILED,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: onlineOffersResponse.response,
        partnerName: ExternalPartnerNameEnum.MTUZO,
        step: step,
        requestResponseLogId: mtuzoRequestResponseLog.id,
      });

      if (!onlineOffersResponse || !onlineOffersResponse?.response?.success) {
        this.logMtuzoError(onlineOffersResponse?.response?.message);
      }

      return onlineOffersResponse.response as OnlineOffersResponseType;
    } catch (error) {
      await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        errorDetails: error,
        status: MzutoApiStatusEnum.FAILED,
      });

      this.logMtuzoError(error);
      return null;
    }
  }

  public async getOnlineDealDetail(
    { offerCode, brandCode }: { offerCode: string; brandCode: string },
    customerId: number,
  ): Promise<OnlineOfferDetailResponseType | null> {
    const action = MtuzoAction.ONLINE_OFFER_DETAIL;
    const step = MtuzoStepEnum.ONLINE_OFFER_DETAIL;
    const request: OnlineOfferDetailRequestType = { action, offerCode, brandCode };
    try {
      const onlineOfferDetail = new OnlineOfferDetail();
      const onlineOfferDetailResponse = await onlineOfferDetail.call(request);
      const mtuzoRequestResponseLog = await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...onlineOfferDetailResponse,
        status: onlineOfferDetailResponse?.response?.success ? MzutoApiStatusEnum.SUCCESS : MzutoApiStatusEnum.FAILED,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: onlineOfferDetailResponse.response,
        partnerName: ExternalPartnerNameEnum.MTUZO,
        step: step,
        requestResponseLogId: mtuzoRequestResponseLog.id,
      });

      if (!onlineOfferDetailResponse || !onlineOfferDetailResponse?.response?.success) {
        this.logMtuzoError(onlineOfferDetailResponse?.response?.message);
      }

      return onlineOfferDetailResponse.response as OnlineOfferDetailResponseType;
    } catch (error) {
      const mtuzoRequestResponseLog = await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        errorDetails: error,
        status: MzutoApiStatusEnum.FAILED,
      });
      Event.emit('external-partner:api-log', {
        request: request,
        partnerName: ExternalPartnerNameEnum.MTUZO,
        step: step,
        requestResponseLogId: mtuzoRequestResponseLog.id,
      });

      this.logMtuzoError(error);
      return null;
    }
  }

  public async getOfflineDealDetail(
    {
      latitude,
      longitude,
      offerCode,
      outletCode,
    }: { latitude: string; longitude: string; offerCode: string; outletCode: string },
    customerId: number,
  ): Promise<OfflineResponeType | null> {
    const action = MtuzoAction.OFFER_DETAIL;
    const step = MtuzoStepEnum.OFFER_DETAIL;
    const request: OfflineOfferDetailRequestType = { action, latitude, longitude, offerCode, outletCode };
    try {
      const offlineOfferDetail = new OfflineOfferDetail();
      const offlineOfferDetailResponse = await offlineOfferDetail.call(request);
      const mtuzoRequestResponseLog = await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...offlineOfferDetailResponse,
        status: offlineOfferDetailResponse?.response?.success ? MzutoApiStatusEnum.SUCCESS : MzutoApiStatusEnum.FAILED,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: offlineOfferDetailResponse.response,
        partnerName: ExternalPartnerNameEnum.MTUZO,
        step: step,
        requestResponseLogId: mtuzoRequestResponseLog.id,
      });

      if (!offlineOfferDetailResponse || !offlineOfferDetailResponse?.response?.success) {
        this.logMtuzoError(offlineOfferDetailResponse?.response?.message);
      }

      return offlineOfferDetailResponse.response as OfflineResponeType;
    } catch (error) {
      const mtuzoRequestResponseLog = await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        errorDetails: error,
        status: MzutoApiStatusEnum.FAILED,
      });
      Event.emit('external-partner:api-log', {
        request: request,
        partnerName: ExternalPartnerNameEnum.MTUZO,
        step: step,
        requestResponseLogId: mtuzoRequestResponseLog.id,
      });

      this.logMtuzoError(error);
      return null;
    }
  }

  public async getCardsByBrand(
    customerId: number,
    { brandCode, cardCodes }: { brandCode: string; cardCodes: string[] },
  ): Promise<CardsByBrandResponseType | null> {
    const action = MtuzoAction.GET_CARDS_AT_BRANDS;
    const step = MtuzoStepEnum.GET_CARDS_AT_BRANDS;
    const request = { action, brandCode, cardCodes };
    try {
      const cardsByBrand = new CardsByBrand();
      const cardsByBrandResponse = await cardsByBrand.call(request);

      await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...cardsByBrandResponse,
        status: cardsByBrandResponse?.response?.success ? MzutoApiStatusEnum.SUCCESS : MzutoApiStatusEnum.FAILED,
      });

      if (!cardsByBrandResponse || !cardsByBrandResponse?.response?.success) {
        this.logMtuzoError(cardsByBrandResponse?.response?.message);
      }

      return cardsByBrandResponse.response as CardsByBrandResponseType;
    } catch (error) {
      await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        errorDetails: error,
        status: MzutoApiStatusEnum.FAILED,
      });

      this.logMtuzoError(error);
      return null;
    }
  }

  private logMtuzoError(error?: string): void {
    Event.emit('log-object', {
      error: { code: this.getErrorCode(error) },
      context: 'mtuzo',
      message: 'mtuzo-error',
    });
  }

  private getErrorCode(error?: string): string {
    for (const [key, errorMessage] of Object.entries(MtuzoErrorCodeEnum)) {
      if (error === errorMessage) {
        return key;
      }
    }
    return MtuzoErrorCodeEnum.MTUZO_API_FAILED;
  }

  private async getCityList(customerId: number): Promise<CityListResponseType | null> {
    const action = MtuzoAction.GET_CITIES;
    const step = MtuzoStepEnum.GET_CITIES;
    const request: CityListRequsetType = { action };
    try {
      const cityList = new CityList();
      const cityListResponse = await cityList.call(request);

      await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...cityListResponse,
        status: cityListResponse?.response?.success ? MzutoApiStatusEnum.SUCCESS : MzutoApiStatusEnum.FAILED,
      });
      return cityListResponse.response as CityListResponseType;
    } catch (error) {
      await MtuzoRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        errorDetails: error,
        status: MzutoApiStatusEnum.FAILED,
      });
      return null;
    }
  }

  public async fetchAndStoreDeals({
    customerId,
    cardCodesToFetchOffers,
    latitude = this.defaultLatitudeLongitude.latitude,
    longitude = this.defaultLatitudeLongitude.longitude,
    canCalculateDistance = true,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
    latitude?: string;
    longitude?: string;
    canCalculateDistance?: boolean;
  }): Promise<void> {
    if (cardCodesToFetchOffers.length) {
      await this.getOnlineDeals({
        customerId,
        cardCodesToFetchOffers,
      });

      await this.getOfflineDeals({
        customerId,
        cardCodesToFetchOffers,
        latitude,
        longitude,
        canCalculateDistance,
      });
    }
  }

  public async getOnlineDeals({
    customerId,
    cardCodesToFetchOffers,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
  }): Promise<ProcessedOnlineDealsType | null> {
    if (!cardCodesToFetchOffers.length) {
      return null;
    }

    const existingOnlineOffers = await this.getExistingOnlineDeals({
      customerId,
      cardCodesToFetchOffers,
    });

    if (!existingOnlineOffers) {
      return this.getLatestOnlineDeals({
        customerId,
        cardCodesToFetchOffers,
      });
    }

    return existingOnlineOffers;
  }

  public async getOfflineDeals({
    customerId,
    cardCodesToFetchOffers,
    latitude = this.defaultLatitudeLongitude.latitude,
    longitude = this.defaultLatitudeLongitude.longitude,
    canCalculateDistance = true,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
    latitude?: string;
    longitude?: string;
    canCalculateDistance?: boolean;
  }): Promise<ProcessedOfflineDealsType | null> {
    if (!cardCodesToFetchOffers.length) {
      return null;
    }

    const existingOffers = await this.getExistingOfflineDeals({
      customerId,
      cardCodesToFetchOffers,
      latitude,
      longitude,
      canCalculateDistance,
    });

    if (!existingOffers) {
      return this.getLatestOfflineDeals({
        customerId,
        cardCodesToFetchOffers,
        latitude,
        longitude,
      });
    }

    return existingOffers;
  }

  private async getExistingOnlineDeals({
    customerId,
    cardCodesToFetchOffers,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
  }): Promise<ProcessedOnlineDealsType | null> {
    const existingOffers = await Cache.viaStorage(Utils.cacheStorage()).get(this.getOnlineDealsKey(customerId));

    if (!existingOffers || !_.isEqual(cardCodesToFetchOffers, existingOffers.cardCodes)) {
      return null;
    }

    const { categoryDeals, cardDeals, brandDeals, hotDeals, totalOffersCount, allOffers } = existingOffers;

    const cardDetails = await this.getCardDataFromCardCodes(cardCodesToFetchOffers);
    const updatedAllOffers = this.processAllDeals(allOffers, cardDetails);

    return {
      categoryDeals,
      cardDeals,
      brandDeals,
      hotDeals,
      totalOffersCount,
      allOffers: updatedAllOffers,
    };
  }

  private async getExistingOfflineDeals({
    customerId,
    cardCodesToFetchOffers,
    latitude,
    longitude,
    canCalculateDistance,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
    latitude: string;
    longitude: string;
    canCalculateDistance: boolean;
  }): Promise<ProcessedOfflineDealsType | null> {
    const existingOffers = await Cache.viaStorage(Utils.cacheStorage()).get(this.getOfflineDealsKey(customerId));

    if (!existingOffers || !_.isEqual(cardCodesToFetchOffers, existingOffers.cardCodes)) {
      return null;
    }

    const {
      latitude: existingLatitude,
      longitude: existingLongitude,
      categoryDeals,
      cardDeals,
      brandDeals,
      hotDeals,
      totalOffersCount,
      allOffers,
    } = existingOffers;

    if (!canCalculateDistance) {
      return existingOffers;
    }

    const currentLocation = {
      latitude: latitude ?? this.defaultLatitudeLongitude.latitude,
      longitude: longitude ?? this.defaultLatitudeLongitude.longitude,
    };
    const existingLocation = { latitude: existingLatitude, longitude: existingLongitude };
    const calculatedDistance = this.calculateDistance(currentLocation, existingLocation);
    if (calculatedDistance > this.maxDistanceDifferenceInDeals) {
      return null;
    }

    const cardDetails = await this.getCardDataFromCardCodes(cardCodesToFetchOffers);

    const updatedAllOffers = this.processAllDeals(allOffers, cardDetails);

    return {
      categoryDeals,
      cardDeals,
      brandDeals,
      hotDeals,
      totalOffersCount,
      allOffers: updatedAllOffers,
      latitude: existingLatitude,
      longitude: existingLongitude,
    };
  }

  public async getLatestOnlineDeals({
    customerId,
    cardCodesToFetchOffers,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
  }): Promise<ProcessedOnlineDealsType> {
    const { existingCardOffers, cardsNotInExistingOffers } = await this.fetchCardDeals(cardCodesToFetchOffers);

    const onlineDeals = await this.fetchOnlineDealsForCustomer(customerId, cardsNotInExistingOffers);
    await this.storeOnlineDealDetails(onlineDeals);

    const groupedOffers = await this.groupDealsByCard({
      cardCodes: cardCodesToFetchOffers,
      deals: [...existingCardOffers, ...onlineDeals],
    });

    return this.processDealsAndCache({
      customerId,
      cardCodesToFetchOffers,
      groupedOffers,
      offerType: DealTypesEnum.ONLINE,
    });
  }

  public async getLatestOfflineDeals({
    customerId,
    cardCodesToFetchOffers,
    latitude,
    longitude,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
    latitude: string;
    longitude: string;
  }): Promise<ProcessedOfflineDealsType> {
    const offlineDeals = await this.fetchOfflineDealsForCustomer({
      cardCodesToFetchOffers,
      customerId,
      latitude,
      longitude,
    });

    const groupedOffers = await this.groupDealsByCard({
      cardCodes: cardCodesToFetchOffers,
      deals: offlineDeals,
    });

    const processedOffers = await this.processDealsAndCache({
      customerId,
      cardCodesToFetchOffers,
      groupedOffers,
      offerType: DealTypesEnum.OFFLINE,
      latitude,
      longitude,
    });

    return {
      ...processedOffers,
      latitude,
      longitude,
    };
  }

  private processAllDeals(
    offers: MtuzoDealsDataType[],
    cardDetails?: { [cardCode: string]: GetCardDataFromVariants },
  ): CustomerDealDataType[] {
    return offers.map((offer: MtuzoDealsDataType) => {
      const {
        brandDisplayName,
        brandName,
        imageUrl,
        brandCode,
        offerCode,
        highlight,
        expiryDate,
        outletDistance,
        category,
        offerType,
        cardCodes,
      } = offer;

      let validOnCards = offer.validOnCards ?? [];
      const cardImages = [];
      let lenderIcons = [];
      const cards = [];

      if (!validOnCards.length && cardDetails) {
        validOnCards = cardCodes.map((cardCode) => cardDetails[cardCode]);
      }

      for (const card of validOnCards) {
        const {
          image,
          lender: { icon },
          id,
          name,
        } = card;
        cardImages.push({ id, image, name });
        lenderIcons.push(icon);
        cards.push(id);
      }
      lenderIcons = _.uniq(lenderIcons);

      return {
        brandName,
        imageUrl,
        outletDistance,
        brandCode: brandCode || '',
        offerCode,
        highlight,
        category,
        expiryDate: expiryDate || '',
        offerType: offerType || '',
        brandDisplayName: brandDisplayName || '',
        cardImages,
        cards,
        cardCodes,
        lenderIcons,
      };
    });
  }

  public async getCardDataFromCardCodes(cardCodes: string[]): Promise<{ [cardCode: string]: GetCardDataFromVariants }> {
    const cardData: { [cardCode: string]: GetCardDataFromVariants } = {};

    const cards = await CreditCardVariant.query()
      .select('cardCodes', 'image', 'id', 'name', 'lenderId')
      .whereRaw(`${CreditCardVariant.queryColumn('cardCodes')} ->> 'amex' IN ('${cardCodes.join("','")}')`)
      .orWhereRaw(`${CreditCardVariant.queryColumn('cardCodes')} ->> 'dinersClub' IN ('${cardCodes.join("','")}')`)
      .orWhereRaw(`${CreditCardVariant.queryColumn('cardCodes')} ->> 'discover' IN ('${cardCodes.join("','")}')`)
      .orWhereRaw(`${CreditCardVariant.queryColumn('cardCodes')} ->> 'masterCard' IN ('${cardCodes.join("','")}')`)
      .orWhereRaw(`${CreditCardVariant.queryColumn('cardCodes')} ->> 'rupay' IN ('${cardCodes.join("','")}')`)
      .orWhereRaw(`${CreditCardVariant.queryColumn('cardCodes')} ->> 'visa' IN ('${cardCodes.join("','")}')`)
      .preload('lender', (query) => {
        query.select('icon');
      });

    for (const card of cards) {
      for (const [network, cardCode] of Object.entries(card.cardCodes)) {
        if (cardCodes.includes(cardCode)) {
          const data = {
            ...card.toObject(),
            cardCode,
            id: `${card.id}_${_.toUpper(_.snakeCase(network))}`,
            creditCardMasterId: card.id,
            image: card.image || defaultCreditCardVariantImage,
          };
          cardData[cardCode] = _.omit(data, 'cardCodes') as GetCardDataFromVariants;
        }
      }
    }

    return cardData;
  }

  private async fetchCardDeals(
    cardCodesToFetchOffers: string[],
  ): Promise<{ existingCardOffers: MtuzoDealsDataType[]; cardsNotInExistingOffers: string[] }> {
    const existingCardOffers = [];
    const cardsNotInExistingOffers = [];

    for (const card of cardCodesToFetchOffers) {
      const cardOffers = await Cache.viaStorage(Utils.cacheStorage()).get(this.getOnlineCardDealsKey(card));
      if (cardOffers) {
        existingCardOffers.push(...cardOffers);
      } else {
        cardsNotInExistingOffers.push(card);
      }
    }
    return { existingCardOffers, cardsNotInExistingOffers };
  }

  private async processDealsAndCache({
    customerId,
    cardCodesToFetchOffers,
    groupedOffers,
    offerType,
    latitude,
    longitude,
  }: {
    customerId: number;
    cardCodesToFetchOffers: string[];
    groupedOffers: OnlineDealsGroupDataType;
    offerType: DealTypesEnum;
    latitude?: string;
    longitude?: string;
  }): Promise<ProcessedOnlineDealsType> {
    const categoryDeals = this.mapCategories(groupedOffers.categoryDeals, categoryImageMap);
    const hotDeals = this.mapHotDeals(groupedOffers.offerTypeDeals?.offline?.offer);
    const brandDeals = this.mapBrands(groupedOffers.brandDeals);
    const cardDeals = this.mapCards(groupedOffers.cardDeals);
    const totalOffersCount = _.sumBy(cardDeals, 'offerCount');
    const allOffers = _.flatMap(groupedOffers.categoryDeals, (categories) => {
      return this.processAllDeals(categories.offer);
    });

    const updatedAllOffers = allOffers.map((offer) => {
      return _.omit(offer, ['cardImages', 'lenderIcons', 'cards']);
    });

    const cacheKey =
      offerType === DealTypesEnum.ONLINE ? this.getOnlineDealsKey(customerId) : this.getOfflineDealsKey(customerId);

    let cachePayload = {
      categoryDeals,
      cardDeals,
      brandDeals,
      hotDeals,
      totalOffersCount,
      cardCodes: cardCodesToFetchOffers,
      allOffers: updatedAllOffers,
    };

    if (offerType === DealTypesEnum.OFFLINE) {
      cachePayload = Object.assign({}, cachePayload, { latitude, longitude });
    }

    await Cache.tags(cacheKey).put(cacheKey, cachePayload, CacheDurationEnum.ONE_HOUR);

    return {
      cardDeals,
      brandDeals,
      categoryDeals,
      hotDeals,
      totalOffersCount,
      allOffers,
    };
  }

  public mapCategories(
    data: Record<string, DealsGroupDataType>,
    categoryImageMap: Record<CategoryEnum, string>,
  ): DealsDataType[] {
    const transformedData = Object.values(data).map((item) => ({
      id: item.id,
      displayValue: item.displayValue,
      image: categoryImageMap[item.id as CategoryEnum] ?? categoryImageMap[CategoryEnum.DEFAULT],
      offerCount: item.offer?.length,
      action: CustomerScreenEnum.DEALS_LISTING_SCREEN,
    }));

    return transformedData.sort((currentOffer, nextOffer) => {
      if (currentOffer.offerCount && nextOffer.offerCount) {
        return nextOffer.offerCount - currentOffer.offerCount;
      }
      return 0;
    });
  }

  public mapHotDeals(offers: MtuzoDealsDataType[]): BrandDataType[] {
    if (!offers) {
      return [];
    }
    const transformedOffers: BrandDataType[] = _.chain(offers)
      .uniqBy('brandName')
      .take(8)
      .map((offer) => ({
        id: offer.brandName,
        displayValue: offer?.brandDisplayName || '',
        distance: offer.outletDistance,
        image: offer.imageUrl,
        brandCode: offer?.brandCode ?? '',
        action: offer?.brandCode ? CustomerScreenEnum.DEALS_DETAILS_SCREEN : CustomerScreenEnum.DEALS_LISTING_SCREEN,
      }))
      .value();
    return transformedOffers;
  }

  public mapBrands(data: Record<string, BrandDealsDataType>): BrandDataType[] {
    const allOffers = Object.values(data).map((brandData) => {
      const { id, displayValue, image, offer }: BrandDealsDataType = brandData;
      const topBrandOrder =
        TopBrands.find((topBrandData) => topBrandData.id.toUpperCase() === displayValue.toUpperCase())?.order ||
        Infinity;
      return {
        id,
        displayValue,
        image: image ?? '',
        order: topBrandOrder,
        brandCode: offer?.brandCode ?? '',
        action: offer?.brandCode ? CustomerScreenEnum.DEALS_DETAILS_SCREEN : CustomerScreenEnum.DEALS_LISTING_SCREEN,
      };
    });

    return allOffers
      .sort((a, b) => a.order - b.order)
      .slice(0, this.totalTopBrandsToShow)
      .map((offer) => _.omit(offer, 'order'));
  }

  public mapCards(data: Record<string, DealsGroupDataType>): DealsDataType[] {
    const transformedData: DealsDataType[] = Object.keys(data).map((key) => ({
      id: data[key].id,
      displayValue: data[key].displayValue,
      image: data[key].image ?? '',
      offerCount: data[key]?.offer?.length ?? 0,
    }));

    return transformedData.sort((currentOffer, nextOffer) => {
      if (currentOffer.offerCount && nextOffer.offerCount) {
        return nextOffer.offerCount - currentOffer.offerCount;
      }
      return 0;
    });
  }

  private async fetchOfflineDealsForCustomer({
    cardCodesToFetchOffers,
    customerId,
    latitude,
    longitude,
  }: {
    cardCodesToFetchOffers: string[];
    customerId: number;
    latitude?: string;
    longitude?: string;
  }): Promise<MtuzoDealsDataType[]> {
    if (!(latitude && longitude)) {
      return [];
    }

    const offlineDealsResponse = await this.getDealsNearby(
      {
        latitude,
        longitude,
        cardCodes: cardCodesToFetchOffers,
        startId: 0,
        count: cardCodesToFetchOffers.length * this.maxDealPerCard,
      },
      customerId,
    );

    return offlineDealsResponse?.response || [];
  }

  private async fetchOnlineDealsForCustomer(
    customerId: number,
    cardsNotInExistingOffers: string[],
  ): Promise<MtuzoDealsDataType[]> {
    if (!cardsNotInExistingOffers.length) {
      return [];
    }

    const onlineOffersResponse = await this.fetchOnlineDeals(
      {
        startId: 0,
        count: cardsNotInExistingOffers.length * this.maxDealPerCard,
        cardCodes: cardsNotInExistingOffers,
      },
      customerId,
    );

    return onlineOffersResponse?.response || [];
  }

  private async storeOnlineDealDetails(onlineDeals: MtuzoDealsDataType[]): Promise<OnlineDealsByCardsType> {
    const groupedDeals: OnlineDealsByCardsType = {};

    onlineDeals.forEach((deal) => {
      deal.cardCodes.forEach((cardCode) => {
        if (!groupedDeals[cardCode]) {
          groupedDeals[cardCode] = [];
        }
        groupedDeals[cardCode].push({
          ...deal,
          cardCodes: [cardCode],
          brandDisplayName: _.startCase(deal.brandName.split(/\.com|\.in/i)[0].toLowerCase()),
        });
      });
    });

    const cachePromises = [];
    for (const [cardCode, deals] of Object.entries(groupedDeals)) {
      cachePromises.push(
        Cache.tags(this.getOnlineCardDealsKey(cardCode)).put(
          this.getOnlineCardDealsKey(cardCode),
          deals,
          CacheDurationEnum.ONE_HOUR,
        ),
      );
    }

    await Promise.all(cachePromises);
    return groupedDeals;
  }

  public async getOnlineDealsGroupedByCards(customerId: number, cardCodes: string[]): Promise<OnlineDealsByCardsType> {
    const codes: string[] = [];
    const cardOffers: OnlineDealsByCardsType = {};

    for (const cardCode of cardCodes) {
      const offerData = (await Cache.viaStorage(Utils.cacheStorage()).get(
        this.getOnlineCardDealsKey(cardCode),
      )) as MtuzoDealsDataType[];

      if (offerData) {
        cardOffers[cardCode] = offerData;
      } else {
        codes.push(cardCode);
      }
    }

    if (!codes.length) {
      return cardOffers;
    }

    const offers = await this.fetchOnlineDealsForCustomer(customerId, cardCodes);
    const processedOffers = await this.storeOnlineDealDetails(offers);

    for (const [key, value] of Object.entries(processedOffers)) {
      cardOffers[key] = value;
    }

    return cardOffers;
  }

  private async groupDealsByCard({
    deals,
    cardCodes,
  }: {
    deals: MtuzoDealsDataType[];
    cardCodes: string[];
  }): Promise<OnlineDealsGroupDataType> {
    const combinedDataArray: MtuzoDealsDataType[] = [];

    const cardDetails = await this.getCardDataFromCardCodes(cardCodes);

    deals.forEach((deal) => {
      const offerCode = deal.offerCode;
      const offerType = deal.brandCode ? DealTypesEnum.ONLINE.toLowerCase() : DealTypesEnum.OFFLINE.toLowerCase();
      const brandCode = deal.brandCode || deal.outletCode;
      const existingDealIndex = combinedDataArray.findIndex((item) => item.offerCode === offerCode);
      if (existingDealIndex !== -1) {
        const uniqueCardCodes = _.uniq([...deal.cardCodes, ...combinedDataArray[existingDealIndex].cardCodes]);
        combinedDataArray[existingDealIndex].cardCodes.length = 0;
        const validOnCards = uniqueCardCodes.map((cardCode) => {
          return cardDetails[cardCode];
        });
        combinedDataArray[existingDealIndex].cardCodes.push(...uniqueCardCodes);
        combinedDataArray[existingDealIndex].validOnCards = validOnCards;
      } else {
        const validOnCards = deal.cardCodes.map((cardCode) => {
          return cardDetails[cardCode];
        });
        const { brandName } = deal;
        const brandDisplayName = _.startCase(brandName.split(/\.com|\.in/i)[0].toLowerCase());
        combinedDataArray.push({ offerType, ...deal, validOnCards: validOnCards, brandDisplayName, brandCode });
      }
    });

    const brandGroupedDeals = _.groupBy(combinedDataArray, 'brandName');
    const categoryGroupedDeals = _.groupBy(combinedDataArray, 'category');
    const offerTypeGroupedDeals = _.groupBy(combinedDataArray, 'offerType');

    const cardGroupedDeals: { [key: string]: MtuzoDealsDataType[] } = {};
    combinedDataArray.forEach((deal) => {
      const { validOnCards = [] } = deal;
      validOnCards.forEach((card) => {
        if (!cardGroupedDeals[card.id]) {
          cardGroupedDeals[card.id] = [];
        }
        cardGroupedDeals[card.id].push(deal);
      });
    });

    const cardDeals = _.mapValues(cardGroupedDeals, (deals, cardId) => {
      const cardData = Object.values(cardDetails).find((card) => card.id === cardId);
      const displayValue = cardData?.name ?? '';
      const image = cardData?.image;
      return {
        id: cardId,
        displayValue,
        image,
        offer: deals,
      };
    });

    const brandDeals = _.mapValues(brandGroupedDeals, (deals, brandName) => {
      const displayValue = deals[0].brandDisplayName || '';
      const image = deals[0]?.imageUrl;
      return {
        id: brandName,
        displayValue,
        offer: deals[0],
        image,
      };
    });

    const groupDeal = (groupedDeals: {
      [key: string]: MtuzoDealsDataType[];
    }): { [key: string]: DealsGroupDataType } => {
      return _.mapValues(groupedDeals, (deals, offerType) => {
        const displayValue = _.startCase(offerType.toLowerCase());
        return {
          id: offerType,
          displayValue,
          offer: deals,
        };
      });
    };
    const offerTypeDeals = groupDeal(offerTypeGroupedDeals);
    const categoryDeals = groupDeal(categoryGroupedDeals);

    return {
      cardDeals,
      categoryDeals,
      offerTypeDeals,
      brandDeals,
      cardCodes,
    };
  }

  private calculateDistance(currentLocation: LocationType, existingLocation: LocationType): number {
    const { latitude: currentLatitude, longitude: currentLongitude } = currentLocation;
    const { latitude: existingLatitude, longitude: existingLongitude } = existingLocation;
    if (!(currentLatitude && currentLongitude)) {
      return 0;
    }
    if (!(existingLatitude && existingLongitude)) {
      return Infinity;
    }

    const currentLongitudeInRadians = (parseFloat(currentLongitude) * Math.PI) / 180;
    const existingLongitudeInRadians = (parseFloat(existingLongitude) * Math.PI) / 180;
    const currentLatitudeInRadians = (parseFloat(currentLatitude) * Math.PI) / 180;
    const existingLatitudeInRadians = (parseFloat(existingLatitude) * Math.PI) / 180;

    if (
      !(
        currentLongitudeInRadians &&
        existingLongitudeInRadians &&
        currentLatitudeInRadians &&
        existingLatitudeInRadians
      )
    ) {
      return Infinity;
    }

    const longitudeDifference = existingLongitudeInRadians - currentLongitudeInRadians;
    const latitudeDifference = existingLatitudeInRadians - currentLatitudeInRadians;
    const halfLatitudeDifferenceSin = Math.sin(latitudeDifference / 2) ** 2;
    const angularDistance =
      2 *
      Math.asin(
        Math.sqrt(
          halfLatitudeDifferenceSin +
            Math.cos(currentLatitudeInRadians) *
              Math.cos(existingLatitudeInRadians) *
              Math.sin(longitudeDifference / 2) ** 2,
        ),
      );

    const earthRadiusKm = 6371;

    const distance = angularDistance * earthRadiusKm;
    return distance * 1000;
  }

  public async getCities(customerId: number): Promise<CityListResponseDataType[]> {
    let existingCityList = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.MTUZO_CITY_LIST);
    if (!existingCityList) {
      const cityList = await this.getCityList(customerId);
      if (!cityList?.response) {
        return [];
      }
      existingCityList = cityList.response;
      await Cache.tags(CacheKeyEnum.MTUZO_CITY_LIST).put(
        CacheKeyEnum.MTUZO_CITY_LIST,
        existingCityList,
        CacheDurationEnum.ONE_DAY,
      );
    }
    return existingCityList;
  }

  public async getCardWiseDeals(
    customerId: number,
    totalCards: CardDataType[],
  ): Promise<{ [key: string]: MtuzoDealsDataType[] }> {
    const cardCodes = new Set(totalCards.map((card) => card.cardCode));
    const { existingCardOffers, cardsNotInExistingOffers } = await this.fetchCardDeals(Array.from(cardCodes));
    const newOffers = await this.fetchOnlineDealsForCustomer(customerId, cardsNotInExistingOffers);
    const combinedOffers = [...existingCardOffers, ...newOffers];

    const cardGroupedDeals: { [key: string]: MtuzoDealsDataType[] } = {};

    for (const deal of combinedOffers) {
      const { cardCodes } = deal;
      for (const cardCode of cardCodes) {
        const cardId = totalCards.find((card) => card.cardCode === cardCode)?.id;
        if (cardId) {
          if (!cardGroupedDeals[cardId]) {
            cardGroupedDeals[cardId] = [];
          }
          cardGroupedDeals[cardId].push(deal);
        }
      }
    }

    return cardGroupedDeals;
  }
}

export default new MtuzoService();
