import { CreditCardLeadRequestType } from 'App/Libraries/CredilioApi/CreditCardLead';
import { CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';
import { LenderEnum } from 'Contracts/enums/Lender';

export type CustomerTimeLineMeta = {
  id: number;
  customerCreditCardId: number;
  requestData: CreditCardLeadRequestType;
  adminLeadDetailUrl: string;
  lenderId?: LenderEnum;
  leadDetails?: CreditCardLeadRequestType;
  isVerified?: boolean;
  source?: CustomerCreditCardSourceEnum;
  creditCardNetworkId?: string | number;
  creditCardVariantId?: string | number;
  creditCardId?: string | number;
  creditCardVariant?: string;
  creditCardList?: string[];
  valuePackId?: string | null;
  voucherId?: string | null;
  creditScorePlanId?: string | null;
};
