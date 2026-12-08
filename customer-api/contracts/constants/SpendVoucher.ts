import { CustomerSpendVoucherStatusEnum, SpendVoucherFilterEnum } from 'Contracts/enums/SpendVoucher';

export const minimumSpendThreshold = 2500;

export const spendVoucherFilterMapping: Record<string, CustomerSpendVoucherStatusEnum | undefined> = {
  [SpendVoucherFilterEnum.ACTIVE]: CustomerSpendVoucherStatusEnum.QUALIFIED,
  [SpendVoucherFilterEnum.LOCKED]: CustomerSpendVoucherStatusEnum.LOCKED,
  [SpendVoucherFilterEnum.ALL]: undefined,
  [SpendVoucherFilterEnum.HISTORY]: CustomerSpendVoucherStatusEnum.CLAIMED,
};

export const lockedVoucherIcon = 'https://cdn.novio.in/static/images/locked-voucher.svg';

export const fuelVoucher = 'https://cdn.novio.in/static/images/fuel-voucher.svg';

export const welcomeVoucher = 'https://cdn.novio.in/static/images/welcome-offer.svg';

export const welcomeVoucherDark = 'https://cdn.novio.in/app/assets/images/welcomeOfferLIte.png';

export const fuelVoucherLight = 'https://cdn.novio.in/app/assets/images/fuel-light.png';

export const fuelVoucherDark = 'https://cdn.novio.in/app/assets/images/fule-dark.png';

export const fuelVoucherBanner = 'https://cdn.novio.in/static/images/fuel-offer-banner.png';

export const welcomeVoucherBanner = 'https://cdn.novio.in/static/images/welcome-offer-banner.png';

export const spendWelcomeVouchers = [
  {
    id: 'TRENDS_VOUCHER',
    voucherTitle: 'Trends Footwear',
    description: '###₹400 Off### on minimum order value of ₹999',
    logo: 'https://cdn.novio.in/app/assets/images/trends-logo.png',
  },
  {
    id: 'AJIO_VOUCHER',
    voucherTitle: 'Ajio',
    description: '###Flat ₹600 Off### on minimum order value of ₹3,000',
    logo: 'https://cdn.novio.in/app/assets/images/ajio-logo.png',
  },
  {
    id: 'SOCH_VOUCHER',
    voucherTitle: 'Soch',
    description: '###₹500 Off### on MOV of ₹1,990',
    logo: 'https://cdn.novio.in/app/assets/images/soch-logo.png',
  },
  {
    id: 'ZOOMIN_VOUCHER',
    voucherTitle: 'Zoomin',
    description: 'Free 2026 Name Planner worth ###Rs.349###',
    logo: 'https://cdn.novio.in/app/assets/images/zoomin-logo.png',
  },
  {
    id: 'JIVISA_VOUCHER',
    voucherTitle: 'JiViSa',
    description: `###Get Flat 40%###  sitewide upto Rs.1000 off on Premium Skincare and Wellness products from JiViSa`,
    logo: 'https://cdn.novio.in/app/assets/images/Jivisa.png',
  },
  {
    id: 'MAN_COMPANY_VOUCHER',
    voucherTitle: 'The Man Company',
    description: '###₹500 Off### on minimum order value of ₹1,500',
    logo: 'https://cdn.novio.in/app/assets/images/mancompany-logo.png',
  },
  {
    id: 'YATRA_VOUCHER',
    voucherTitle: 'Yatra',
    description: '###Flat 10% off on domestic flights### upto ₹500',
    logo: 'https://cdn.novio.in/app/assets/images/yatra-logo.png',
  },
  {
    id: 'ABHIBUS_VOUCHER',
    voucherTitle: 'AbhiBus',
    description: '###Get 20% upto ₹200 Instant Discount +### 10% upto ₹200 AbhiBus Cashback',
    logo: 'https://cdn.novio.in/app/assets/images/abhibus-logo.png',
  },
  {
    id: 'PHARMEASY_VOUCHER',
    voucherTitle: 'PharmEasy',
    description: '###Upto 50% Off + Additional ₹650 Off### on lab tests worth ₹1,799 & above',
    logo: 'https://cdn.novio.in/app/assets/images/pharmeasy-logo.png',
  },
  {
    id: 'WOW_SKIN_SCIENCE_VOUCHER',
    voucherTitle: 'WOW Skin Science',
    description: '###₹400 Off### on minimum order value of ₹999',
    logo: 'https://cdn.novio.in/app/assets/images/wow-logo.png',
  },
];
