import { type UploadArgs } from './upload.js';
import NovioNotificationLog from '../logger/novio_logging/index.ts';
import { type CleverTapEventType } from './trigger_event/base.js';
import EventUploader from './trigger_event/upload_event.js';
import { type CleverTapEventProfileType } from './trigger_profile/base.js';
import ProfileUploader from './trigger_profile/profile_event.js';

/**
 * Facade retaining the original public API. Internally it composes a
 * logger and the two uploaders, and dispatches to whichever uploader
 * matches the notification's type via polymorphism (no branching on the
 * uploader's internals — only on which instance to pick).
 */
class CleverTapEventService {
  private readonly logger = new NovioNotificationLog();

  private readonly eventUploader = new EventUploader(this.logger);

  private readonly profileUploader = new ProfileUploader(this.logger);

  public uploadEvent(args: UploadArgs<CleverTapEventType>): Promise<void> {
    return this.eventUploader.upload(args);
  }

  public uploadProfile(args: UploadArgs<CleverTapEventProfileType>): Promise<void> {
    return this.profileUploader.upload(args);
  }
}

export default new CleverTapEventService();
