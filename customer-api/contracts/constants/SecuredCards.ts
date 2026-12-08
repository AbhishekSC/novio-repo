import { NovioLenderEnum } from 'Contracts/enums/Customer';
import {
  SecuredCreditCardVariantEnum,
  SecuredCreditCardVariationAEnum,
  SecuredCreditCardVariationAOptionsIdEnum,
} from 'Contracts/enums/CustomerCreditCard';

export const SecuredCreditCardVariantDepositAmount = {
  BASIC: 2000,
  PREMIUM: 10000,
  ELITE: 25000,
  DEFAULT: 5000,
};

export const SecuredCardsList = [
  {
    id: SecuredCreditCardVariantEnum.DCB_SELECT,
    cardId: SecuredCreditCardVariantEnum.DCB_SELECT,
    cardName: 'DCB novio Select Credit Card',
    lender: NovioLenderEnum.DCB,
    tags: [
      { text: 'Guaranteed Approval', type: 'success' },
      { text: 'Lifetime Free', type: 'info' },
    ],
    headerTitle: 'DCB novio credit card',
    headerSubTitle: 'FD starting at ₹25,000',
    cardImage: 'https://cdn.novio.in/static/icons/dcb-select-16012026-2.png',
    bankLogo: 'https://cdn.credilio.in/static/lenders/logo/dcb.png',
    benefits: [
      {
        icon: 'https://cdn.novio.in/static/icons/secured-card-plane.png',
        title: 'Airport Lounge access + Free Physical Card',
      },
      {
        icon: 'https://cdn.novio.in/static/icons/secured-card-star.png',
        title: 'Earn 10% novio coins + Instant savings of ₹11,000+',
      },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: '12% savings on top brands' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Exclusive RuPay benefits' },
    ],
    action: { text: 'Apply Now', screen: 'DCB_APPLY_NOW_SCREEN' },
    fdAmount: 25000,
    bgColor: '#FF0D0D0D',
    borderColor: '#FF2F2C34',
  },

  {
    id: SecuredCreditCardVariantEnum.SBM_PREMIUM,
    cardId: SecuredCreditCardVariantEnum.SBM_PREMIUM,
    cardName: 'SBM novio Credit Card',
    lender: NovioLenderEnum.SBM,
    tags: [
      { text: 'Guaranteed Approval', type: 'success' },
      { text: 'Lifetime Free', type: 'info' },
    ],
    headerTitle: 'SBM novio credit card',
    headerSubTitle: 'FD starting at ₹10,000',
    cardImage: 'https://cdn.novio.in/static/icons/sbm-premium-16012026-2.png',
    bankLogo: 'https://cdn.novio.in/static/lenders/logo/sbm-16012026.png',
    benefits: [
      {
        icon: 'https://cdn.novio.in/static/icons/secured-card-star.png',
        title: 'Earn 10% novio coins + Free Physical Card',
      },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Instant savings of ₹11,000 +' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: '12% savings on top brands' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Exclusive RuPay benefits' },
    ],
    action: { text: 'Apply Now', screen: 'SBM_LOGIN_BOTTOM_SHEET' },
    fdAmount: 10000,
    bgColor: '#FF2E1C54',
    borderColor: '#FF3F2B6B',
  },
  {
    id: SecuredCreditCardVariantEnum.DCB_PLATINUM,
    cardId: SecuredCreditCardVariantEnum.DCB_PLATINUM,
    cardName: 'DCB novio Platinum Credit Card',
    lender: NovioLenderEnum.DCB,
    tags: [
      { text: 'Guaranteed Approval', type: 'success' },
      { text: 'Lifetime Free', type: 'info' },
    ],
    headerTitle: 'DCB novio credit card',
    headerSubTitle: 'FD starting at ₹10,000',
    cardImage: 'https://cdn.novio.in/static/icons/dcb-platinum-20260211.png',
    bankLogo: 'https://cdn.credilio.in/static/lenders/logo/dcb.png',
    benefits: [
      {
        icon: 'https://cdn.novio.in/static/icons/secured-card-star.png',
        title: 'Earn 10% novio coins + Free Physical Card',
      },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Instant savings of ₹11,000 +' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: '12% savings on top brands' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Exclusive RuPay benefits' },
    ],
    action: { text: 'Apply Now', screen: 'DCB_APPLY_NOW_SCREEN' },
    fdAmount: 10000,
    bgColor: '#FF292929',
    borderColor: '#FF3F2B6B',
  },
  {
    id: SecuredCreditCardVariantEnum.SBM_BASIC,
    cardId: SecuredCreditCardVariantEnum.SBM_BASIC,
    cardName: 'SBM novio Credit Card',
    lender: NovioLenderEnum.SBM,
    tags: [
      { text: 'Guaranteed Approval', type: 'success' },
      { text: 'Lifetime Free', type: 'info' },
    ],
    headerTitle: 'SBM novio credit card',
    headerSubTitle: 'FD starting at ₹2,000',
    cardImage: 'https://cdn.novio.in/static/icons/sbm-basic-16012026-2.png',
    bankLogo: 'https://cdn.novio.in/static/lenders/logo/sbm-16012026.png',
    benefits: [
      {
        icon: 'https://cdn.novio.in/static/icons/secured-card-star.png',
        title: 'Earn 10% novio coins + Free Virtual Card',
      },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Instant savings of ₹11,000 +' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: '12% savings on top brands' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Exclusive RuPay benefits' },
    ],
    action: { text: 'Apply Now', screen: 'SBM_LOGIN_BOTTOM_SHEET' },
    fdAmount: 2000,
    bgColor: '#FF493278',
    borderColor: '#FF3E3D3E',
  },
  {
    id: SecuredCreditCardVariantEnum.DCB_PLATINUM,
    cardId: SecuredCreditCardVariantEnum.DCB_PLATINUM,
    lender: NovioLenderEnum.DCB,
    cardName: 'DCB novio Platinum Credit Card',
    tags: [
      { text: 'Guaranteed Approval', type: 'success' },
      { text: 'Lifetime Free', type: 'info' },
    ],
    headerTitle: 'DCB novio credit card',
    headerSubTitle: 'FD starting at ₹2,000',
    cardImage: 'https://cdn.novio.in/static/icons/dcb-platinum-20260211.png',
    bankLogo: 'https://cdn.credilio.in/static/lenders/logo/dcb.png',
    benefits: [
      {
        icon: 'https://cdn.novio.in/static/icons/secured-card-star.png',
        title: 'Earn 10% novio coins + Free Virtual Card',
      },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Instant savings of ₹11,000 +' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: '12% savings on top brands' },
      { icon: 'https://cdn.novio.in/static/icons/secured-card-star.png', title: 'Exclusive RuPay benefits' },
    ],
    action: { text: 'Apply Now', screen: 'DCB_APPLY_NOW_SCREEN' },
    fdAmount: 2000,
    bgColor: '#3D3D3D',
    borderColor: '#707070',
  },
];

export const SecuredCardsListVariationA = [
  {
    order: 1,
    type: SecuredCreditCardVariationAEnum.APP_BAR,
    data: {
      title: 'Build your novio credit card',
    },
  },
  {
    type: SecuredCreditCardVariationAEnum.CARDS_TYPE_SELECTION_SECTION,
    order: 2,
    data: {
      items: [
        {
          id: SecuredCreditCardVariationAOptionsIdEnum.INSTANT_VIRTUAL,
          order: 1,
          title: 'Instant virtual card',
          cardType: 'Instant virtual card',
          subTitle: '+ novio benefits',
          iconUrl: 'https://cdn.novio.in/static/images/novio-virtual.webp',
          badge: '',
          ctaText: 'Continue',
          selected: true,
          data: {
            fdAmount: 2000,
          },
        },
        {
          id: SecuredCreditCardVariationAOptionsIdEnum.PHYSICAL_CARD,
          order: 2,
          title: 'Physical card',
          cardType: 'Physical card',
          subTitle: '+ Instant virtual card + novio benefits',
          iconUrl: 'https://cdn.novio.in/static/images/novio-physical.webp',
          badge: 'Recommended',
          ctaText: 'Continue',
          selected: false,
          data: {
            fdAmount: 10000,
          },
        },
        {
          id: SecuredCreditCardVariationAOptionsIdEnum.AIRPORT_LOUNGE,
          order: 3,
          title: 'Airport lounge access',
          cardType: 'Airport lounge access',
          subTitle: '+ Physical Card + Instant virtual card \n+ novio benefits',
          iconUrl: 'https://cdn.novio.in/static/images/novio-lounge.webp',
          badge: '',
          ctaText: 'Apply Now',
          selected: false,
          data: {
            fdAmount: 25000,
          },
        },
      ],
    },
  },
  {
    order: 3,
    type: SecuredCreditCardVariationAEnum.CARD_LIMIT_SECTION,
    data: {
      title: 'Your Card Limit',
      items: [
        {
          subComponentId: SecuredCreditCardVariationAOptionsIdEnum.INSTANT_VIRTUAL,
          creditLimitCardTitle: 'Credit limit',
          creditLimitCardAmount: '₹1,800',
          fdAmountCardTitle: 'FD Amount',
          fdAmountCardAmount: '₹2,000',
          description: 'Guaranteed approval based on fixed deposit. No income or credit bureau checks required.',
        },
        {
          subComponentId: SecuredCreditCardVariationAOptionsIdEnum.PHYSICAL_CARD,
          creditLimitCardTitle: 'Credit limit',
          creditLimitCardAmount: '₹9,000',
          fdAmountCardTitle: 'FD Amount',
          fdAmountCardAmount: '₹10,000',
          description: 'Guaranteed approval based on fixed deposit. No income or credit bureau checks required.',
        },
        {
          subComponentId: SecuredCreditCardVariationAOptionsIdEnum.AIRPORT_LOUNGE,
          creditLimitCardTitle: 'Credit limit',
          creditLimitCardAmount: '₹22,500',
          fdAmountCardTitle: 'FD Amount',
          fdAmountCardAmount: '₹25,000',
          description: 'Guaranteed approval based on fixed deposit. No income or credit bureau checks required.',
        },
      ],
    },
  },
  {
    type: SecuredCreditCardVariationAEnum.BENEFITS_SECTION,
    order: 4,
    data: {
      title: 'novio Benefits on all cards',
      items: [
        {
          subComponentId: SecuredCreditCardVariationAOptionsIdEnum.INSTANT_VIRTUAL,
          benefits: [
            {
              id: 'shopping_discount',
              title: 'Instant shopping discounts',
              description: 'Save upto ₹11,000+',
            },
            {
              id: 'novio_coins',
              title: 'Earn up to 10% novio coins',
              description: 'Use novio coins to save up to 12% on top brands',
            },
          ],
        },
        {
          subComponentId: SecuredCreditCardVariationAOptionsIdEnum.PHYSICAL_CARD,
          benefits: [
            {
              id: 'shopping_discount',
              title: 'Instant shopping discounts',
              description: 'Save upto ₹11,000+',
            },
            {
              id: 'novio_coins',
              title: 'Earn up to 10% novio coins',
              description: 'Use novio coins to save up to 12% on top brands',
            },
          ],
        },
        {
          subComponentId: SecuredCreditCardVariationAOptionsIdEnum.AIRPORT_LOUNGE,
          benefits: [
            {
              id: 'shopping_discount',
              title: 'Instant shopping discounts',
              description: 'Save upto ₹11,000+',
            },
            {
              id: 'novio_coins',
              title: 'Earn up to 10% novio coins',
              description: 'Use novio coins to save up to 12% on top brands',
            },
          ],
        },
      ],
    },
  },
  {
    type: SecuredCreditCardVariationAEnum.STICKY_BUTTON,
    order: 5,
    data: {
      ctaText: 'Apply Now',
    },
  },
];

export const DcbCardBinMapping = {
  [SecuredCreditCardVariantEnum.DCB_SELECT]: '6530 9726',
  [SecuredCreditCardVariantEnum.DCB_PLATINUM]: '6530 9437',
};

export const IobCardBinMapping = {
  [SecuredCreditCardVariantEnum.IOB_SELECT]: '6530 8814',
  [SecuredCreditCardVariantEnum.IOB_PLATINUM]: '6530 9751',
};
