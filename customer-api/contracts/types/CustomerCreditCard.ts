import { CustomerCreditCardScreenEnum, CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DateTime } from 'luxon';

export type CustomerCreditCardMetaType = {
  source: CustomerCreditCardSourceEnum;
  dateOpened?: string;
  accountNumber?: string;
  deletedAt?: DateTime;
};

export type CustomerCreditCardResponseType = {
  lenderId: LenderEnum;
  lenderName: string;
  lenderLogo: string;
  lenderIcon?: string;
  customerCreditCardId: number;
  creditCardVariantId?: string;
  creditCardVariantName?: string;
  creditCardVariantSavings?: string;
  creditCardVariantImage?: string;
  creditCardNetworkId?: string;
  creditCardNetworkName?: string;
  creditCardNetworkImage?: string;
  isVerified: boolean;
  action: { screen: CustomerCreditCardScreenEnum | null; disableBackOnCardVariantSelection?: boolean };
  offerCount?: number;
  brandLogos?: string[];
  dealCardId?: string;
  lenderBackgroundImage?: string;
  canViewCardOffers?: boolean;
  cardId?: string;
};

export type CustomerCreditCardListType = {
  data: CustomerCreditCardResponseType[];
  totalCardsCount: number;
  verifiedCardsCount: number;
  notVerifiedCardsCount: number;
};

export type CustomerCardPopupType = {
  showPopup: boolean;
  popupImageUrl: string;
  customerCardFound: boolean;
  cardCounts: number;
};
