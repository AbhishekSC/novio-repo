import _ from 'lodash';
import CleverTapRequestResponseLog, { CleverTapEventTypeEnum } from 'App/Models/CleverTapRequestResponseLog';
import UploadProfileService, { UpdateProfileDataPayloadType, UploadProfileRequestDataType } from './uploadProfile';
import { CleverTapSbmApiResponseStatusEnum, CleverTapSbmEventEnum } from '../CleverTapSbm/contract/enums';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

export enum UploadStatusEnum {
  PARTIAL_SUCCESS = 'PARTIAL_SUCCESS',
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

export type CleverTapQueuePayload = {
  profileData?: UploadProfileDataType;
};

export type UploadProfileDataType = {
  payload: Omit<UploadProfileRequestDataType, 'timestamp'>;
  eventName: CleverTapSbmEventEnum;
};

export type CleverTapCustomerEventPayloadType = {
  id: number;
  name?: string;
  phone: number;
  screenName?: string | null;
  status?: string;
  code?: string;
};

const CleverTapSbmApiCodeMappings = {
  [CleverTapEventTypeEnum.UPLOAD_EVENT]: MonitoringCode.CLEVERTAP_SBM_UPLOAD_EVENT,
  [CleverTapEventTypeEnum.UPLOAD_PROFILE]: MonitoringCode.CLEVERTAP_SBM_UPLOAD_PROFILE,
};

class CleverTapSbmService {
  public getCleverTapSbmApiCode(code: CleverTapEventTypeEnum): MonitoringCode {
    return CleverTapSbmApiCodeMappings[code];
  }

  public async uploadProfile({ payload, eventName }: UploadProfileDataType): Promise<UploadStatusEnum> {
    const type = CleverTapEventTypeEnum.UPLOAD_PROFILE;
    try {
      const uploadProfileRequestData: UploadProfileRequestDataType = {
        ...payload,
        timestamp: Date.now() / 1000,
      };
      const uploadProfileService = new UploadProfileService();
      const uploadProfileResponse = await uploadProfileService.call(uploadProfileRequestData);
      await CleverTapRequestResponseLog.validateCreate({
        type,
        step: eventName,
        request: payload,
        ...uploadProfileResponse,
      });
      if (uploadProfileResponse.response?.status === CleverTapSbmApiResponseStatusEnum.FAIL) {
        MonitoringService.logMetric({ code: this.getCleverTapSbmApiCode(type), status: 'error', error: {} });
        return UploadStatusEnum.TECHNICAL_ERROR;
      }
      MonitoringService.logMetric({
        code: this.getCleverTapSbmApiCode(type),
        responseTime: uploadProfileResponse.responseTime,
        status: 'success',
      });
      return UploadStatusEnum.SUCCESS;
    } catch (error) {
      await this.storeError({
        error,
        type,
      });
      return UploadStatusEnum.TECHNICAL_ERROR;
    }
  }

  private async storeError({
    error,
    type,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    type: CleverTapEventTypeEnum;
  }): Promise<void> {
    const message =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    MonitoringService.logMetric({ code: this.getCleverTapSbmApiCode(type), status: 'error', error });

    await CleverTapRequestResponseLog.validateCreate({
      type,
      errorDetails: { message },
    });
  }

  public async handleSbmProfileData(payload: UpdateProfileDataPayloadType): Promise<UploadProfileDataType> {
    try {
      return {
        payload: {
          identity: payload.contactNumber.toString(),
          profileData: payload,
        },
        eventName: CleverTapSbmEventEnum.CT_UPDATE_PROFILE,
      };
    } catch (error) {
      throw error;
    }
  }
}

export default new CleverTapSbmService();
