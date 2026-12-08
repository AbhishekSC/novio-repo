import { LenderEnum } from 'Contracts/enums/Lender';

export type LenderResponseType = {
  id: LenderEnum;
  name: string;
  shortName: string;
  isActive: boolean;
  icon?: string;
};
