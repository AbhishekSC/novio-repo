import { SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';

export type SecurityCheckParametersType = {
  isRooted: boolean;
  isRootCloaking: boolean;
  installationSource: string;
  applicationIds: string[];
  isVirtualDevice: boolean;
  memoryIntegrityCheckFailed: boolean;
  runtimeVerificationFailed: boolean;
  debuggingToolsDetected: boolean;
  proxyNetworkDetected: boolean;
  vpnNetworkDetected: boolean;
  isAppLockEnabled: boolean;
  isApkLockEnabled: boolean;
  developerOptionEnabled: boolean;
  usbDebuggingEnabled: boolean;
  activeUsbConnection: boolean;
  wirelessDebuggingEnabled: boolean;
  senderId: string;
  isSenderIdValid: boolean;
  runtimeManipulationToolDetected: boolean;
  keyloggerDetected: boolean;
  unsecuredWifiDetected: boolean;
  deviceIntegrityCheckPassed: boolean;
  isBlockedDevice?: boolean;
};

export type SecurityCheckResponseType = {
  action: SecurityActionEnum;
  messages: string[];
  harmfulApplicationIds: string[];
};

export type GooglePlayVerdictsResponseType = {
  tokenPayloadExternal: {
    requestDetails: {
      requestPackageName: string;
      requestHash: string;
      timestampMillis: string;
    };
    appIntegrity: {
      appRecognitionVerdict: string;
      packageName: string;
      certificateSha256Digest: string[];
      versionCode: string;
    };
    deviceIntegrity: {
      deviceRecognitionVerdict: string[];
      deviceAttributes: {
        sdkVersion: number;
      };
      recentDeviceActivity: {
        deviceActivityLevel: string;
      };
    };
    accountDetails: {
      appLicensingVerdict: string;
    };
    environmentDetails: {
      appAccessRiskVerdict: {
        appsDetected: string[];
      };
      playProtectVerdict: string;
    };
  };
};
