import _ from 'lodash';
import Validator from './Validator';
import Base from '../Base';

export type StoreUtmDetailsRequestType = {
  applicationId: number;
  data: {
    utmReferrer?: string;
    utmSource?: string;
    utmCampaign?: string;
    organizationCode?: string;
  };
  meta: Partial<{
    trackerName: string;
    campaignName: string;
    subCampaignId: string;
    subCampaignName: string;
    publisherId: string;
    subPulisherId: string;
    eventSource: string;
    partner: string;
    mediaSource: string;
    channel: string;
    campaignId: string;
    campaignType: string;
    siteId: string;
    campaign: string;
    afAd: string;
    afCId: string;
    afAdId: string;
    afAdset: string;
    afChannel: string;
    afAdsetId: string;
    advertisingId: string;
    isRetargeting: boolean;
    lastUpdatedAt: string;
  }>;
  canUpdateUtmFields: boolean;
  isSameAttributionSource: boolean;
};

export type StoreUtmDetailsResponseDataType = {
  success: boolean;
  message?: string;
  data?: Partial<{
    isAttributedToNovio: boolean;
    organizationCode: string;
  }>;
};

export default class StoreUtmDetailsService extends Base<StoreUtmDetailsRequestType, StoreUtmDetailsResponseDataType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/application/store-utm-details';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public processResponseBeforeTranspose(data: Record<string, any>): Record<string, any> {
    if (data?.result?.message) {
      const message = data.result.message;
      const payload = _.omit(data, 'result');
      return {
        ...payload,
        message,
      };
    }

    return data;
  }
}
