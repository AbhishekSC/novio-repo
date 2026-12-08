import { type UploadArgs } from './upload.js';
import { type MixpanelEventType } from './trigger_event/base.js';
import EventUploader from './trigger_event/event_upload.js';
import { type MixpanelEventProfileType } from './trigger_profile/base.js';
import ProfileUploader from './trigger_profile/profile_upload.js';
import NovioNotificationLog from '../logger/novio_logging/index.ts';

type UploadMixpanelProfileWithoutTokenRequestDataType = Omit<MixpanelEventProfileType, 'token'>;

class MixpanelEventService {
  private readonly logger = new NovioNotificationLog();

  private readonly eventUploader = new EventUploader(this.logger);

  private readonly profileUploader = new ProfileUploader(this.logger);

  public uploadEvent(args: UploadArgs<MixpanelEventType>): Promise<void> {
    return this.eventUploader.upload(args);
  }

  public uploadProfile(args: UploadArgs<UploadMixpanelProfileWithoutTokenRequestDataType>): Promise<void> {
    return this.profileUploader.upload(args);
  }
}

export default new MixpanelEventService();
