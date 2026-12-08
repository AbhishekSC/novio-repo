import Base from '../Base';
import { FirebaseAnalyticsEventEnum } from '../contract/enums';
import Validator from './Validator';

export type UploadEventRequestDataType = {
  appInstanceId: string;
  nonPersonalizedAds?: boolean;
  userId?: string;
  timestampMicros?: number;
  events: {
    name: string;
    params: Record<string, unknown>;
  };
};

type UploadEventApiRequestDataType = {
  app_instance_id: string;
  non_personalized_ads: boolean;
  user_id: string;
  timestamp_micros: number;
  events: {
    name: FirebaseAnalyticsEventEnum | string;
    params: Record<string, unknown>;
  };
};

export type UploadEventResponseDataType = {
  success: boolean;
};

type UploadEventApiResponseDataType = {
  success: boolean;
};

export default class UploadEvent extends Base<
  UploadEventRequestDataType,
  UploadEventApiRequestDataType,
  UploadEventApiResponseDataType,
  UploadEventResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public requestKeyMap(): Record<keyof UploadEventRequestDataType, keyof UploadEventApiRequestDataType> {
    return {
      appInstanceId: 'app_instance_id',
      nonPersonalizedAds: 'non_personalized_ads',
      userId: 'user_id',
      timestampMicros: 'timestamp_micros',
      events: 'events',
    };
  }

  public responseKeyMap(): Record<keyof UploadEventApiResponseDataType, keyof UploadEventResponseDataType> {
    return {
      success: 'success',
    };
  }
}
