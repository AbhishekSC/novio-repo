import Event from '@ioc:Adonis/Core/Event';
import DeviceSecurityValidationDetail from 'App/Models/DeviceSecurityValidationDetail';
import {
  DefaultIntegrityFailureAction,
  GooglePlayIntegrityActionMapping,
  SecurityParametersMapping,
} from 'Contracts/constants/DeviceSecurity';
import { AppPlatform } from 'Contracts/enums/Core';
import { GooglePlayIntegrityVerdictEnum, SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';
import {
  GooglePlayVerdictsResponseType,
  SecurityCheckParametersType,
  SecurityCheckResponseType,
} from 'Contracts/types/DeviceSecurity';
import DeviceBlockListService from './DeviceBlockListService';
import DeviceIntegrityCheckService from './DeviceIntegrityCheckService';
import HarmfulApplicationService, { HarmfulAppsValidationResponseType } from './HarmfulApplicationService';

class DeviceSecurityCheckService {
  public async performDeviceSecurityCheck({
    deviceDetails,
    securityParameters,
    integrityToken,
    headers,
    ipAddress,
  }: {
    deviceDetails: { deviceId: string; platform: AppPlatform } & Record<string, unknown>;
    securityParameters: SecurityCheckParametersType;
    integrityToken?: string;
    headers: Record<string, unknown>;
    ipAddress: string;
  }): Promise<SecurityCheckResponseType> {
    let action = SecurityActionEnum.PASS;
    const messages: string[] = [];
    let harmfulApplicationIds: string[] = [];
    let realTimeAlert = false;

    let deviceIntegrityCheckResponse;
    securityParameters.deviceIntegrityCheckPassed = true;

    for (const [key, value] of Object.entries(securityParameters)) {
      let actionDetails = {} as
        | HarmfulAppsValidationResponseType
        | {
            expectedValue: boolean | string[];
            action: SecurityActionEnum;
            message: string;
            alert: boolean;
          };

      if (key === 'applicationIds') {
        actionDetails = (await HarmfulApplicationService.validateApps(
          value as string[],
        )) as HarmfulAppsValidationResponseType;

        harmfulApplicationIds = actionDetails.harmfulApplicationIds;
      } else {
        actionDetails = SecurityParametersMapping[key];
        if (!actionDetails) {
          continue;
        }

        if (deviceDetails.platform === AppPlatform.IOS && key === 'developerOptionEnabled') {
          continue;
        }
        if (typeof actionDetails.expectedValue === 'boolean' && value === actionDetails.expectedValue) {
          continue;
        }

        if (Array.isArray(actionDetails.expectedValue) && actionDetails.expectedValue.includes(value as string)) {
          continue;
        }
      }

      if (actionDetails.action === SecurityActionEnum.BLOCK) {
        action = SecurityActionEnum.BLOCK;
      } else if (actionDetails.action === SecurityActionEnum.WARN && action !== SecurityActionEnum.BLOCK) {
        action = SecurityActionEnum.WARN;
      }

      if (!realTimeAlert) {
        realTimeAlert = actionDetails.alert;
      }

      if (actionDetails.message) {
        messages.push(actionDetails.message);
      }
    }

    const deviceBlockListDetails = await DeviceBlockListService.blockDeviceCheck(deviceDetails.deviceId);
    if (deviceBlockListDetails) {
      messages.push(deviceBlockListDetails.message);
      securityParameters.isBlockedDevice = true;

      if (deviceBlockListDetails.action === SecurityActionEnum.BLOCK) {
        action = SecurityActionEnum.BLOCK;
      } else if (deviceBlockListDetails.action === SecurityActionEnum.WARN && action !== SecurityActionEnum.BLOCK) {
        action = SecurityActionEnum.WARN;
      }

      if (!realTimeAlert) {
        realTimeAlert = deviceBlockListDetails.alert;
      }
    }

    const response = {
      action,
      messages,
      harmfulApplicationIds,
    };

    const deviceSecurityValidationDetail = await DeviceSecurityValidationDetail.validateCreate({
      deviceId: deviceDetails.deviceId,
      deviceDetails,
      ipAddress,
      headers,
      platform: deviceDetails.platform,
      securityParameters,
      integrityToken,
      isBlocked: action === SecurityActionEnum.BLOCK,
      isWarned: action === SecurityActionEnum.WARN,
      response,
      deviceIntegrityCheckResponse,
    });

    if (realTimeAlert) {
      Event.emit('trigger:device-security-email-alert', {
        deviceSecurityValidationDetailId: deviceSecurityValidationDetail.id,
      });
    }

    return response;
  }

  public async performAndroidDeviceIntegrityCheck({
    deviceDetails,
    integrityToken,
  }: {
    deviceDetails: { deviceId: string; platform: AppPlatform } & Record<string, unknown>;
    integrityToken?: string;
  }): Promise<{
    action: SecurityActionEnum;
    messages: string[];
    alert: boolean;
    deviceIntegrityCheckResponse?: {
      response?: GooglePlayVerdictsResponseType;
      error?: Record<string, unknown>;
    };
  }> {
    if (!integrityToken) {
      const actionDetails = DefaultIntegrityFailureAction;
      return {
        action: actionDetails.action,
        alert: actionDetails.alert,
        messages: [actionDetails.message],
      };
    }

    const deviceIntegrityCheckResponse = await DeviceIntegrityCheckService.performAndroidDeviceIntegrityCheck({
      deviceDetails,
      integrityToken,
    });

    let alert = false;
    let action = SecurityActionEnum.PASS;
    const messages = [];

    if (deviceIntegrityCheckResponse.response) {
      const response = deviceIntegrityCheckResponse?.response?.tokenPayloadExternal;

      const appRecognitionVerdict = response?.appIntegrity?.appRecognitionVerdict;
      if (appRecognitionVerdict) {
        const actionDetails = GooglePlayIntegrityActionMapping.appRecognitionVerdict[appRecognitionVerdict];
        if (actionDetails) {
          alert ||= actionDetails.alert;
          action = actionDetails.action;
          messages.push(actionDetails.message);
        }
      }

      const deviceRecognitionVerdict = response?.deviceIntegrity?.deviceRecognitionVerdict;
      if (!deviceRecognitionVerdict) {
        const actionDetails =
          GooglePlayIntegrityActionMapping.deviceRecognitionVerdict?.[GooglePlayIntegrityVerdictEnum.EMPTY];
        if (actionDetails) {
          alert ||= actionDetails.alert;
          if (action !== SecurityActionEnum.BLOCK) {
            action = actionDetails.action;
          }
          messages.push(actionDetails.message);
        }
      } else {
        deviceRecognitionVerdict.forEach((verdict) => {
          const actionDetails = GooglePlayIntegrityActionMapping.deviceRecognitionVerdict[verdict];
          if (actionDetails) {
            alert ||= actionDetails.alert;
            if (action !== SecurityActionEnum.BLOCK) {
              action = actionDetails.action;
            }
            messages.push(actionDetails.message);
          }
        });
      }

      const deviceActivityLevel = response?.deviceIntegrity?.recentDeviceActivity?.deviceActivityLevel;
      if (deviceActivityLevel) {
        const actionDetails = GooglePlayIntegrityActionMapping.deviceActivityLevel?.[deviceActivityLevel];
        if (actionDetails) {
          alert ||= actionDetails.alert;
          if (action !== SecurityActionEnum.BLOCK) {
            action = actionDetails.action;
          }
          messages.push(actionDetails.message);
        }
      }

      const appLicensingVerdict = response?.accountDetails?.appLicensingVerdict;
      if (appLicensingVerdict) {
        const actionDetails = GooglePlayIntegrityActionMapping.appLicensingVerdict?.[appLicensingVerdict];
        if (actionDetails) {
          alert ||= actionDetails.alert;
          if (action !== SecurityActionEnum.BLOCK) {
            action = actionDetails.action;
          }
          messages.push(actionDetails.message);
        }
      }

      const appAccessRiskVerdict = response?.environmentDetails?.appAccessRiskVerdict;
      if (appAccessRiskVerdict) {
        const detectedSources = appAccessRiskVerdict.appsDetected || [];
        detectedSources.forEach((source) => {
          const details = GooglePlayIntegrityActionMapping.appsDetected[source];
          if (details) {
            alert ||= details.alert;
            if (action !== SecurityActionEnum.BLOCK) {
              action = details.action;
            }
            messages.push(details.message);
          }
        });
      }

      const playProtectVerdict = response?.environmentDetails?.playProtectVerdict;
      if (playProtectVerdict) {
        const actionDetails = GooglePlayIntegrityActionMapping.playProtectVerdict?.[playProtectVerdict];
        if (actionDetails) {
          alert ||= actionDetails.alert;
          if (action !== SecurityActionEnum.BLOCK) {
            action = actionDetails.action;
          }
          messages.push(actionDetails.message);
        }
      }
    } else {
      const actionDetails = DefaultIntegrityFailureAction;
      action = actionDetails.action;
      alert ||= actionDetails.alert;
      messages.push(actionDetails.message);
    }

    return {
      action,
      messages,
      alert,
      deviceIntegrityCheckResponse,
    };
  }
}

export default new DeviceSecurityCheckService();
