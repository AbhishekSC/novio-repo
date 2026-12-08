import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '../contracts/enum/index.js';
import { NotificationUploader } from '../upload.js';
import UploadProfileService, {
  type CleverTapEventProfileType,
  type UploadCleverTapProfileResponseDataType,
} from './base.js';

/** Concrete uploader for CleverTap profiles. */
class ProfileUploader extends NotificationUploader<CleverTapEventProfileType, UploadCleverTapProfileResponseDataType> {
  public readonly type = NotificationTypeEnum.PROFILE;

  protected readonly monitoringCode = MonitoringCode.CLEVERTAP_UPLOAD_PROFILE;

  protected createService(): UploadProfileService {
    return new UploadProfileService();
  }
}

export default ProfileUploader;
