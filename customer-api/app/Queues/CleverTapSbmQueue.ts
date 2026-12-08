import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import CleverTapSbmService, { UploadStatusEnum } from 'App/Libraries/CleverTapSbm';
import CleverTapQueueLog from 'App/Models/CleverTapQueueLog';
import _ from 'lodash';
import { UploadProfileDataType } from 'App/Libraries/CleverTapSbm';
import { CleverTapSbmEventEnum } from 'App/Libraries/CleverTapSbm/contract/enums';
import { UpdateProfileDataPayloadType } from 'App/Libraries/CleverTapSbm/uploadProfile';

export type CleverTapQueueOptions = UpdateProfileDataPayloadType & {
  step: CleverTapSbmEventEnum;
};

export type CleverTapQueueResponse = {
  uploadProfile: UploadStatusEnum | undefined;
};

export type CleverTapQueuePayloadType = { cleverTapQueueLogId: number };
class CleverTapSbmQueue extends BaseKafkaQueue<CleverTapQueuePayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ cleverTapQueueLogId }: CleverTapQueuePayloadType, error: any): Promise<void> {
    await CleverTapQueueLog.validateUpdate(cleverTapQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: CleverTapQueueOptions): Promise<void> {
    const cleverTapQueueLog = await CleverTapQueueLog.validateCreate({
      step: options.step,
      params: options,
      retryCount: 0,
    });
    try {
      await this.add({ cleverTapQueueLogId: cleverTapQueueLog.id });
    } catch (error) {
      Object.assign(cleverTapQueueLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await cleverTapQueueLog.save();
    }
  }

  public async retry({ cleverTapQueueLogId }: CleverTapQueuePayloadType): Promise<void> {
    try {
      await this.add({ cleverTapQueueLogId });
    } catch (error) {
      await CleverTapQueueLog.validateUpdate(cleverTapQueueLogId, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
    }
  }

  public async process({ cleverTapQueueLogId }: CleverTapQueuePayloadType): Promise<boolean> {
    const cleverTapQueueLog = await CleverTapQueueLog.find(cleverTapQueueLogId);
    if (!cleverTapQueueLog) {
      return false;
    }
    try {
      let payload: UploadProfileDataType | undefined;
      const response: Partial<CleverTapQueueResponse> = {};
      switch (cleverTapQueueLog.step) {
        case CleverTapSbmEventEnum.CT_UPDATE_PROFILE:
          payload = await CleverTapSbmService.handleSbmProfileData(cleverTapQueueLog.params);
          break;
        default:
          throw new Error(`${cleverTapQueueLog.step} step is not in queue`);
      }
      response.uploadProfile = await CleverTapSbmService.uploadProfile(payload);

      if ([response.uploadProfile].includes(UploadStatusEnum.TECHNICAL_ERROR)) {
        throw new Error('Technical Error during Event / Profile upload');
      }
      Object.assign(cleverTapQueueLog, {
        sent: true,
        sentAt: DateTime.local(),
        response: response,
        error: false,
      });
      await cleverTapQueueLog.save();
      return true;
    } catch (error) {
      const errorDetails = _.uniq([cleverTapQueueLog.errorDetails, error.message].filter((x) => !!x)).join(', ');
      await this.storeError({ cleverTapQueueLogId }, errorDetails);
      return false;
    }
  }
}

export default new CleverTapSbmQueue();
