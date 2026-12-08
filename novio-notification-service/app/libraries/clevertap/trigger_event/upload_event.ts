import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '../contracts/enum/index.js';
import { NotificationUploader } from '../upload.js';
import UploadEventService, { type CleverTapEventType, type UploadCleverTapEventResponseDataType } from './base.js';

/** Concrete uploader for CleverTap events. */
class EventUploader extends NotificationUploader<CleverTapEventType, UploadCleverTapEventResponseDataType> {
  public readonly type = NotificationTypeEnum.EVENT;

  protected readonly monitoringCode = MonitoringCode.CLEVERTAP_UPLOAD_EVENT;

  protected createService(): UploadEventService {
    return new UploadEventService();
  }
}

export default EventUploader;
