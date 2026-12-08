import DeviceIntegrityCheck from 'App/Models/DeviceIntegrityCheck';
import { DateTime } from 'luxon';
import FirebaseService from 'App/Libraries/Firebase/Notifications/index';
import GooglePlayService from 'App/Libraries/GooglePlay/index';
import { VerifyAppCheckTokenResponse } from 'firebase-admin/app-check';
import { AppPlatform } from 'Contracts/enums/Core';
import { GooglePlayVerdictsResponseType } from 'Contracts/types/DeviceSecurity';

class DeviceIntegrityCheckService {
  public async getDeviceIntegrityCheckData(deviceId: string): Promise<DeviceIntegrityCheck | null> {
    return DeviceIntegrityCheck.query().where({ deviceId }).first();
  }

  public async performIosDeviceIntegrityCheck({
    deviceDetails,
    integrityToken,
  }: {
    integrityToken: string;
    deviceDetails: { deviceId: string } & Record<string, unknown>;
  }): Promise<{ isVerified: boolean; response?: VerifyAppCheckTokenResponse; error?: Record<string, unknown> }> {
    const deviceId = deviceDetails.deviceId;
    const deviceIntegrityCheckData = await this.getDeviceIntegrityCheckData(deviceId);

    const isValidated =
      deviceIntegrityCheckData &&
      DateTime.now().diff(
        DateTime.fromJSDate(deviceIntegrityCheckData?.integrityCheckDateTime as unknown as Date),
        'hours',
      ).hours < 1;

    if (isValidated) {
      return deviceIntegrityCheckData.integrityCheckResponse;
    }

    const integrityCheckResponse = await FirebaseService.verifyAppToken(integrityToken);

    const verifyTokenData = {
      deviceDetails,
      integrityToken,
      integrityCheckResponse,
      integrityCheckDateTime: DateTime.now(),
    };

    if (deviceIntegrityCheckData) {
      await DeviceIntegrityCheck.validateUpdate(deviceIntegrityCheckData.id, verifyTokenData);
    } else {
      await DeviceIntegrityCheck.validateCreate({
        deviceId,
        ...verifyTokenData,
      });
    }

    return integrityCheckResponse;
  }

  public async performAndroidDeviceIntegrityCheck({
    deviceDetails,
    integrityToken,
  }: {
    deviceDetails: { deviceId: string; platform: AppPlatform } & Record<string, unknown>;
    integrityToken: string;
  }): Promise<{ response?: GooglePlayVerdictsResponseType; error?: Record<string, unknown> }> {
    const deviceId = deviceDetails.deviceId;

    const verifyIntegrityTokenResponse = await GooglePlayService.verifyPlayIntegrityToken({
      deviceId,
      integrityToken,
    });

    const deviceIntegrityCheckData = await this.getDeviceIntegrityCheckData(deviceId);

    const verifyTokenData = {
      deviceDetails,
      integrityToken,
      integrityCheckResponse: verifyIntegrityTokenResponse,
      integrityCheckDateTime: DateTime.now(),
    };

    if (deviceIntegrityCheckData) {
      await DeviceIntegrityCheck.validateUpdate(deviceIntegrityCheckData.id, verifyTokenData);
    } else {
      await DeviceIntegrityCheck.validateCreate({
        deviceId,
        ...verifyTokenData,
      });
    }
    return verifyIntegrityTokenResponse;
  }
}

export default new DeviceIntegrityCheckService();
