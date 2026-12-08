import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import env from '#start/env';
import { NotificationUploader } from '../upload.js';
import { type ApiResponseData } from '../base.js';
import UploadMixpanelProfile, {
  type MixpanelEventProfileType,
  type UploadMixpanelProfileResponseDataType,
} from './base.js';

type UploadMixpanelProfileWithoutTokenRequestDataType = Omit<MixpanelEventProfileType, 'token'>;

class ProfileUploader extends NotificationUploader<
  UploadMixpanelProfileWithoutTokenRequestDataType,
  UploadMixpanelProfileResponseDataType
> {
  public readonly type = NotificationTypeEnum.PROFILE;

  protected readonly monitoringCode = MonitoringCode.MIXPANEL_UPLOAD_PROFILE;

  protected createService(): {
    call: (
      data: Partial<UploadMixpanelProfileWithoutTokenRequestDataType>,
    ) => Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>>;
  } {
    const uploadProfile = new UploadMixpanelProfile();

    return {
      call: (
        data: Partial<UploadMixpanelProfileWithoutTokenRequestDataType>,
      ): Promise<ApiResponseData<UploadMixpanelProfileResponseDataType>> => {
        const uploadProfileRequestData = {
          token: env.get('MIXPANEL_USERNAME'),
          distinctId: data.distinctId,
          profileData: data.profileData,
        };

        return uploadProfile.call(uploadProfileRequestData);
      },
    };
  }
}

export default ProfileUploader;
