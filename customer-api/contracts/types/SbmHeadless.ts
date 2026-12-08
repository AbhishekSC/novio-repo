import { SbmHeadlessScreenEnum } from 'Contracts/enums/SbmHeadless';
import { DateTime } from 'luxon';

export type SbmHeadlessPanScreenPrefillType = Partial<{
  fullName: string;
  pan: string;
  birthDate: string | null;
  canEditFullName: boolean;
  canEditPan: boolean;
  canEditBirthDate: boolean;
}>;

export type SbmHeadlessPanScreenDataType = {
  isPanVerified: boolean;
  prefill: SbmHeadlessPanScreenPrefillType;
};

export type SbmHeadlessPersonalInfoScreenDataType = {
  email: string | null;
} & SbmHeadlessEmailVerificationDataType;

export type SbmHeadlessPersonalInfoScreenUpdateResponseType = {
  success: boolean;
};

export type WorkingHourType = {
  key: string;
  value: string;
};

export type VkycSlotType = {
  dateTime: string | null;
  epoch: number | null;
  value: string;
};

export type SbmHeadlessKycScreenAgentAvailabilityResponseType = {
  isAgentAvailable: boolean;
  title?: string;
  subTitle?: string | null;
  workingHours: WorkingHourType[];
  slots?: VkycSlotType[];
};

export type SbmHeadlessKycScreenKycExpiryTimeResponseType = {
  isKycExpired: boolean;
  aadharCompletedDate?: DateTime;
  kycExpiryDate?: DateTime;
};

export type SbmHeadlessKycScreenDataType = SbmHeadlessKycScreenAgentAvailabilityResponseType &
  SbmHeadlessKycScreenKycExpiryTimeResponseType;

export type SbmHeadlessEmailVerificationDataType = { canEditEmail: boolean };

export type SbmHeadlessGetDataByScreenType = {
  [SbmHeadlessScreenEnum.PAN_SCREEN]: SbmHeadlessPanScreenDataType;
  [SbmHeadlessScreenEnum.PERSONAL_INFO_SCREEN]: SbmHeadlessPersonalInfoScreenDataType;
  [SbmHeadlessScreenEnum.SBM_VKYC_SCREEN]: SbmHeadlessKycScreenDataType;
  [SbmHeadlessScreenEnum.SBM_EMAIL_OTP_SCREEN]: SbmHeadlessEmailVerificationDataType;
};

export type SbmHeadlessUpdateDataByScreenType = {
  [SbmHeadlessScreenEnum.PERSONAL_INFO_SCREEN]: SbmHeadlessPersonalInfoScreenUpdateResponseType;
};

export type SbmHeadlessGetDataResponseType<T extends SbmHeadlessScreenEnum = SbmHeadlessScreenEnum> =
  SbmHeadlessGetDataByScreenType[T];

export type SbmHeadlessUpdateDataResponseType<T extends keyof SbmHeadlessUpdateDataByScreenType> =
  SbmHeadlessUpdateDataByScreenType[T];

export type SbmHeadlessUpdateDataPayloadType = {
  email?: string;
};
