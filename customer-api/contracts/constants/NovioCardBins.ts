import { NovioLenderEnum } from 'Contracts/enums/Customer';

export const NovioCardBins: Partial<Record<NovioLenderEnum, string[]>> = {
  [NovioLenderEnum.SBM]: ['652923'],
  [NovioLenderEnum.DCB]: ['653097', '653094'],
  [NovioLenderEnum.IOB]: ['653088', '653097'],
};
