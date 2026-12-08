import Utils from 'App/Utils/Utils';
import { GooglePlayIntegrityVerdictEnum, SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';

export const SecurityParametersMapping: Record<
  string,
  {
    expectedValue: boolean | string[];
    action: SecurityActionEnum;
    message: string;
    alert: boolean;
  }
> = {
  isRooted: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Device is rooted',
    alert: false,
  },
  isRootCloaking: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Device modifications are hidden',
    alert: false,
  },
  installationSource: {
    expectedValue: ['IS_INSTALLED_FROM_PLAY_STORE', 'IS_INSTALLED_FROM_APP_STORE'],
    action: Utils.isProduction() ? SecurityActionEnum.WARN : SecurityActionEnum.WARN,
    message: 'App must be installed from the official store',
    alert: false,
  },
  isVirtualDevice: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Virtual devices are not supported',
    alert: true,
  },
  memoryIntegrityCheckFailed: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Device memory check failed',
    alert: true,
  },
  runtimeVerificationFailed: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Runtime verification failed',
    alert: true,
  },
  debuggingToolsDetected: {
    expectedValue: false,
    action: SecurityActionEnum.WARN,
    message: 'Debugging tools detected',
    alert: false,
  },
  proxyNetworkDetected: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Proxy network detected',
    alert: false,
  },
  vpnNetworkDetected: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'VPN connection not supported',
    alert: false,
  },
  isAppLockEnabled: {
    expectedValue: true,
    action: SecurityActionEnum.WARN,
    message: 'Please enable app lock',
    alert: false,
  },
  isApkLockEnabled: {
    expectedValue: true,
    action: SecurityActionEnum.WARN,
    message: 'Please enable APK lock',
    alert: false,
  },
  developerOptionEnabled: {
    expectedValue: false,
    action: SecurityActionEnum.WARN,
    message: 'Please turn off developer options',
    alert: false,
  },
  usbDebuggingEnabled: {
    expectedValue: false,
    action: SecurityActionEnum.WARN,
    message: 'USB debugging must be turned off',
    alert: false,
  },
  activeUsbConnection: {
    expectedValue: false,
    action: SecurityActionEnum.WARN,
    message: 'Please disconnect USB',
    alert: false,
  },
  wirelessDebuggingEnabled: {
    expectedValue: false,
    action: SecurityActionEnum.WARN,
    message: 'Wireless debugging must be disabled',
    alert: false,
  },
  isSenderIdValid: {
    expectedValue: true,
    action: SecurityActionEnum.WARN,
    message: 'Invalid sender ID detected',
    alert: false,
  },
  runtimeManipulationToolDetected: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Runtime manipulation tools detected',
    alert: true,
  },
  keyloggerDetected: {
    expectedValue: false,
    action: SecurityActionEnum.BLOCK,
    message: 'Keylogger detected',
    alert: true,
  },
  unsecuredWifiDetected: {
    expectedValue: false,
    action: SecurityActionEnum.WARN,
    message: 'Unsecured Wi-Fi detected',
    alert: false,
  },
  deviceIntegrityCheckPassed: {
    expectedValue: true,
    action: SecurityActionEnum.WARN,
    message: 'Device integrity check failed',
    alert: false,
  },
};

export const HarmfulApplicationActionMapping: Record<
  SecurityActionEnum,
  {
    action: SecurityActionEnum;
    message: string;
    alert: boolean;
  }
> = {
  [SecurityActionEnum.BLOCK]: {
    action: SecurityActionEnum.BLOCK,
    message: 'Harmful apps detected',
    alert: false,
  },
  [SecurityActionEnum.WARN]: {
    action: SecurityActionEnum.WARN,
    message: 'Harmful apps detected!',
    alert: false,
  },
  [SecurityActionEnum.PASS]: {
    action: SecurityActionEnum.PASS,
    message: '',
    alert: false,
  },
};

export const GooglePlayIntegrityActionMapping: Record<
  string,
  Record<string, { action: SecurityActionEnum; message: string; alert: boolean }>
> = {
  appRecognitionVerdict: {
    [GooglePlayIntegrityVerdictEnum.PLAY_RECOGNIZED]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNRECOGNIZED_VERSION]: {
      action: SecurityActionEnum.WARN,
      message: 'Unrecognized app version',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNEVALUATED]: {
      action: SecurityActionEnum.WARN,
      message: 'App recognition failed',
      alert: false,
    },
  },

  deviceRecognitionVerdict: {
    [GooglePlayIntegrityVerdictEnum.MEETS_DEVICE_INTEGRITY]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.MEETS_BASIC_INTEGRITY]: {
      action: SecurityActionEnum.WARN,
      message: 'Device passes only basic integrity',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.MEETS_STRONG_INTEGRITY]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.MEETS_VIRTUAL_INTEGRITY]: {
      action: SecurityActionEnum.WARN,
      message: 'App is running on virtualized environment',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.EMPTY]: {
      action: SecurityActionEnum.WARN,
      message: 'Integrity checks failed',
      alert: false,
    },
  },

  deviceActivityLevel: {
    [GooglePlayIntegrityVerdictEnum.LEVEL_1]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.LEVEL_2]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.LEVEL_3]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.LEVEL_4]: {
      action: SecurityActionEnum.WARN,
      message: 'High device activity detected',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNEVALUATED]: {
      action: SecurityActionEnum.WARN,
      message: 'Device activity level could not be evaluated',
      alert: false,
    },
  },

  appLicensingVerdict: {
    [GooglePlayIntegrityVerdictEnum.LICENSED]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNLICENSED]: {
      action: SecurityActionEnum.WARN,
      message: 'App is not licensed, may be pirated or sideloaded',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNEVALUATED]: {
      action: Utils.isProduction() ? SecurityActionEnum.WARN : SecurityActionEnum.WARN,
      message: 'App licensing check failed',
      alert: false,
    },
  },

  appsDetected: {
    [GooglePlayIntegrityVerdictEnum.KNOWN_INSTALLED]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNKNOWN_INSTALLED]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.KNOWN_CAPTURING]: {
      action: SecurityActionEnum.WARN,
      message: 'Known screen capture apps detected',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNKNOWN_CAPTURING]: {
      action: SecurityActionEnum.WARN,
      message: 'Unknown screen capture apps detected',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.KNOWN_OVERLAYS]: {
      action: SecurityActionEnum.WARN,
      message: 'Known overlay apps detected',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNKNOWN_OVERLAYS]: {
      action: SecurityActionEnum.WARN,
      message: 'Unknown overlay apps detected',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.KNOWN_CONTROLLING]: {
      action: SecurityActionEnum.WARN,
      message: 'Known controlling apps detected',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNKNOWN_CONTROLLING]: {
      action: SecurityActionEnum.WARN,
      message: 'Unknown controlling apps detected',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.EMPTY]: {
      action: SecurityActionEnum.WARN,
      message: 'Risky apps detected',
      alert: false,
    },
  },

  playProtectVerdict: {
    [GooglePlayIntegrityVerdictEnum.NO_ISSUES]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.NO_DATA]: {
      action: SecurityActionEnum.PASS,
      message: '',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.POSSIBLE_RISK]: {
      action: SecurityActionEnum.WARN,
      message: 'Play Protect is turned off',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.MEDIUM_RISK]: {
      action: SecurityActionEnum.WARN,
      message: 'Play Protect detected potentially harmful apps',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.HIGH_RISK]: {
      action: SecurityActionEnum.WARN,
      message: 'Play Protect detected maliscious apps',
      alert: false,
    },
    [GooglePlayIntegrityVerdictEnum.UNEVALUATED]: {
      action: SecurityActionEnum.WARN,
      message: 'Play Protect could not be evaluated',
      alert: false,
    },
  },
};

export const DefaultIntegrityFailureAction = {
  action: SecurityActionEnum.WARN,
  message: 'Device integrity check failed',
  alert: false,
};
