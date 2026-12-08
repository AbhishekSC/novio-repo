import { LenderEnum } from 'Contracts/enums/Lender';

export type CredilioProCreditCardResponseType = {
  lenderId: LenderEnum;
  creditCardMasterId: string;
  cardIssuedDate: string;
};
