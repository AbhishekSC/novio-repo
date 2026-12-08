import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export type CleverTapAddBannerCallbackApiResponseType = {
  customer_id: number;
  image: string;
  type: OfferBannerTypeEnum;
  screen: CustomerScreenEnum;
  target: OfferBannerTargetEnum;
  target_url: string;
  start_date: string;
  end_date: string;
  order: number;
};

export type RblNovioMixPanelCleverTapEventsPayloadType = {
  mobile: number;
  name: string;
  eventName: CleverTapEventEnum;
  mixPanelEventName: MixPanelEventsEnum;
  resumeLink?: string;
  resumeDeepLink?: string;
  recommendedCardsList?: string;
  offeredRblCardVariants?: string;
  selectedRblCardVariant?: string;
  creditLimit?: number;
};
