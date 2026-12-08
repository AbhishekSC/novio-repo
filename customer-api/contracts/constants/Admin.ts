import { CustomerOnboardingDisplayStatusEnum } from 'Contracts/enums/Admin';
import { CustomerStatusEnum } from 'Contracts/enums/Customer';
import { OldRegistrationStatusEnum, RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';

export const StatusAndDisplayStatusMapping = [
  {
    displayStatus: 'Mobile Entered',
    status: CustomerOnboardingDisplayStatusEnum.MOBILE_ENTERED,
  },
  {
    displayStatus: 'OTP Verified',
    status: CustomerOnboardingDisplayStatusEnum.OTP_VERIFIED,
  },
  {
    displayStatus: 'PAN Verified',
    status: CustomerOnboardingDisplayStatusEnum.PAN_VERIFIED,
  },
  {
    displayStatus: 'Registration Completed',
    status: CustomerOnboardingDisplayStatusEnum.REGISTRATION_COMPLETED,
  },
  {
    displayStatus: 'Account Suspended',
    status: CustomerOnboardingDisplayStatusEnum.ACCOUNT_SUSPENDED,
  },
  {
    displayStatus: 'In Progress',
    status: CustomerOnboardingDisplayStatusEnum.IN_PROGRESS,
  },
];

export const CustomerStatusAndStatusMapping: Record<
  CustomerOnboardingDisplayStatusEnum,
  Array<RegistrationStatusEnum | CustomerStatusEnum | OldRegistrationStatusEnum>
> = {
  [CustomerOnboardingDisplayStatusEnum.MOBILE_ENTERED]: [RegistrationStatusEnum.MOBILE_ENTERED_VERIFY_OTP],
  [CustomerOnboardingDisplayStatusEnum.OTP_VERIFIED]: [RegistrationStatusEnum.OTP_VERIFIED_FETCH_PAN],
  [CustomerOnboardingDisplayStatusEnum.PAN_VERIFIED]: [
    RegistrationStatusEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE,
    RegistrationStatusEnum.PAN_ENTERED_VERIFY_PRIMARY_CONTACT,
    RegistrationStatusEnum.PAN_ENTERED_PRIMARY_CONTACT_VERIFICATION_FAILED,
  ],
  [CustomerOnboardingDisplayStatusEnum.REGISTRATION_COMPLETED]: [CustomerStatusEnum.APPROVED],
  [CustomerOnboardingDisplayStatusEnum.ACCOUNT_SUSPENDED]: [CustomerStatusEnum.SUSPENDED],
  [CustomerOnboardingDisplayStatusEnum.IN_PROGRESS]: [
    OldRegistrationStatusEnum.SIM_BINDING_COMPLETE,
    OldRegistrationStatusEnum.PAN_ENTERED_UPDATE_BUREAU,
    OldRegistrationStatusEnum.BUREAU_FLOW_VERIFY_MASKED_MOBILE,
    OldRegistrationStatusEnum.BUREAU_FAILED_CREDILIO_VERIFICATION,
  ],
};
