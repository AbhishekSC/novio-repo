import { CreditCardNetworkEnum } from 'Contracts/enums/CreditCardNetworkEnum';
import { CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';

export const creditCardNetworkPriority: Partial<Record<CreditCardNetworkEnum, number>> = {
  [CreditCardNetworkEnum.MASTER_CARD]: 2,
  [CreditCardNetworkEnum.AMEX]: 4,
  [CreditCardNetworkEnum.VISA]: 1,
  [CreditCardNetworkEnum.RUPAY]: 3,
};

export const CustomerCreditCardSource: Record<CustomerCreditCardSourceEnum, string> = {
  [CustomerCreditCardSourceEnum.BUREAU_REPORT]: 'Bureau Report',
  [CustomerCreditCardSourceEnum.CREDILIO_PRO]: 'Credilio Pro',
  [CustomerCreditCardSourceEnum.NOVIO]: 'Novio',
};

export const defaultLenderBackgroundImage = 'https://cdn.credilio.in/static/novio/credit-card/default.png';
export const defaultLenderIconImage = 'https://cdn.novio.in/static/icons/5.gif';
export const defaultCreditCardVariantImage = 'https://cdn.credilio.in/static/credit-card/default-variant.png';
