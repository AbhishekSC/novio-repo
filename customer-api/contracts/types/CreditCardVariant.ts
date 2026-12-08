import { LenderEnum } from 'Contracts/enums/Lender';

export type CreditCardVariantResponseType = {
  id: string;
  lenderId: LenderEnum;
  name: string;
  isActive: boolean;
  image?: string;
  savings?: string;
};
