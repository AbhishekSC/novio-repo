import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';
import { DateTime } from 'luxon';

export type WelcomeOfferResponseType = {
  success: boolean;
  screen: CustomerScreenEnum;
  message?: string;
  promoCode?: string;
  selectedOffer?: WelcomeOfferOptionsEnum;
  banner?: string;
};

export type OfferRedemptionDetailsResponseType = {
  promoCode: string;
  redirectionUrl: string;
  offerSelectedDate: DateTime;
};
