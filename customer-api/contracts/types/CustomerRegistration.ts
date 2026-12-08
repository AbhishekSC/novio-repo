import { DeviceInfo } from 'App/Models/CustomerDevice';
import { AppPlatform } from 'Contracts/enums/Core';
import { CustomerDetailsCaptureTypeEnum, CustomerScreenEnum, SpenseLender } from 'Contracts/enums/Customer';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';

export type StatusSubStatusNextActionReturnType = {
  screen: RegistrationScreenEnum | CustomerScreenEnum | null;
  lenderId?: SpenseLender;
  customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
};

export const StatusAndActionReturnTypeDefault: StatusSubStatusNextActionReturnType = {
  screen: null,
};

export type CustomerDeviceDataRequestType = {
  deviceId: string;
  platform: AppPlatform;
  token?: string;
  deviceInfo?: DeviceInfo;
  androidId: string;
  androidSetId: string;
  androidAdvId: string;
  appInstanceId?: string;
};
