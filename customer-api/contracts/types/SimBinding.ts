import { CustomerScreenEnum, SpenseLender } from '../enums/Customer';
import { SimBindingServiceProviderEnum } from '../enums/Sms';

export type DeviceInfo =
  | {
      deviceId: string;
      simSlot: string;
      imei?: string;
      serviceProvider?: SimBindingServiceProviderEnum;
    }
  | Record<string, unknown>;

export type InitiateResponseType = {
  success: boolean;
  message?: string;
  maskedMobile?: string;
  action: { screen: CustomerScreenEnum; lenderId?: SpenseLender };
  key?: string;
};
export type BindResponseType = Partial<{
  hash: string;
  providerNumber: number;
  action: { screen: CustomerScreenEnum };
  success: boolean;
  message: string;
}>;
export type StatusResponseType = {
  success: boolean;
  error: boolean;
  isCardActivated?: boolean;
  message?: string;
  customerCode?: string;
  action?: { screen?: CustomerScreenEnum };
};
export type ValidateSimBindingResponseType = {
  success: boolean;
  message?: string;
  screen: CustomerScreenEnum | null;
  lenderId?: SpenseLender;
};

export type SimBindingDeviceInfo = {
  ip: string;
  deviceId: string;
  simIdentifier: string;
};
