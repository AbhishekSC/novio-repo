import type DiscoverySession from 'App/Models/DiscoverySession';

export type DiscoverySessionRequestType = {
  token: string;
  isDiscoveryUser: true;
  session: DiscoverySession;
};

import Customer from 'App/Models/Customer';

declare module '@ioc:Adonis/Core/Request' {
  interface RequestContract {
    startTime: bigint;
    discoverySession?: DiscoverySessionRequestType;
    bearerToken?: string;
    customer?: Customer;
    onArrivalUserId?: string;
  }
}
