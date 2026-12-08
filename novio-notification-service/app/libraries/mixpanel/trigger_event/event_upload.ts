import { MonitoringCode } from '#contracts/enums/monitoring_code';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';
import { NotificationUploader } from '../upload.js';
import TriggerMixpanelEvent, { type MixpanelEventType, type TriggerMixpanelEventResponseDataType } from './base.js';

class EventUploader extends NotificationUploader<MixpanelEventType, TriggerMixpanelEventResponseDataType> {
  public readonly type = NotificationTypeEnum.EVENT;

  protected readonly monitoringCode = MonitoringCode.MIXPANEL_UPLOAD_EVENT;

  protected createService(): TriggerMixpanelEvent {
    return new TriggerMixpanelEvent();
  }
}

export default EventUploader;
