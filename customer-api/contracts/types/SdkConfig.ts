import { SdkEnum } from 'Contracts/enums/SdkConfig';

export type SdkConfigType = {
  redirectUrl: string;
  whitelistedDomains: string[];
};

export type AppCredentialsType = Record<SdkEnum, SdkConfigType>;
