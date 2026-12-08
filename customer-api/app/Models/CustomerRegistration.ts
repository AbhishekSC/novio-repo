import { afterFetch, afterFind, column, computed } from '@ioc:Adonis/Lucid/Orm';
import BaseNumberIdModel from 'App/Models/BaseNumberIdModel';

import { RegistrationScreenEnum, RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { BureauJourneyTypeEnum, BureauStatusEnum } from 'Contracts/enums/Core';
import {
  CustomerDeviceDataRequestType,
  StatusAndActionReturnTypeDefault,
  StatusSubStatusNextActionReturnType,
} from 'Contracts/types/CustomerRegistration';
import Utils from 'App/Utils/Utils';
import { CustomerRegistrationScreenMappings } from 'Contracts/constants/CustomerRegistration';
import { CredilioCustomerProfileType } from 'App/Libraries/CredilioApi/contracts/types/CustomerProfile';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import { LenderEnum } from 'Contracts/enums/Lender';
import { DiscoveryScreenSelectedLenderEnum } from 'Contracts/enums/Customer';

export type CustomerRegistrationMetaType = Partial<{
  isPanVerified: boolean;
  panVerifiedDate: string; //UTC Timestamp changed using .toSQL()
  isPanTermsAccepted: boolean;
  panTermsAcceptanceDate: string; // UTC time changed using .toSQL()
  journeyType: BureauJourneyTypeEnum;
  bureauStatus: BureauStatusEnum;
  bureauConsentSentAt: string;
  bureauOtpVerified: boolean;
  isBureauMaskedMobile: boolean;
  bureauJourneyInitiated: boolean;
  confirmedMismatchedMobile: number;
  selectedMaskedMobile: string;
  maskedMobile: number;
  maskedMobiles: string[];
  mismatchedMobileVerifyCount: number;
  deviceData: CustomerDeviceDataRequestType;
  credilioCustomerProfile: CredilioCustomerProfileType;
  fetchBureauFromCredilio: boolean;
  utmOrgCode?: string;
  getPanfromCustomer?: boolean;
  bureauCallSuccess?: boolean;
  onboardingLenderDeeplinkAssignment?: OnboardingLenderDeeplinkAssignmentEnum;
  discoveryToken?: string;
  referralCode: string;
  discoveryScreenSelectedLender?: LenderEnum | DiscoveryScreenSelectedLenderEnum | null;
}>;

export default class CustomerRegistration extends BaseNumberIdModel {
  public static table = 'tbl_customer_registrations';

  @column()
  public mobile: number;

  @column()
  public hash: string;

  @column()
  public pan: string;

  @column()
  public fullName: string;

  @column()
  public lastName: string;

  @computed({ serializeAs: 'first_name' })
  public get firstName(): string | null {
    const firstName = this.fullName?.split(' ')?.shift();
    return firstName || null;
  }

  @computed({ serializeAs: 'middle_name' })
  public get middleName(): string | null {
    const fullNameSplit = this.fullName?.split(' ');
    return fullNameSplit?.length > 2 ? fullNameSplit?.slice(1, -1)?.join(' ') : null;
  }

  @column()
  public customerId: number;

  @column()
  public meta: CustomerRegistrationMetaType;

  @column()
  public token: string;

  @column()
  public deviceId: string;

  @column()
  public deviceDetail: Record<string, unknown>;

  @column()
  public status: RegistrationStatusEnum;

  public _action: StatusSubStatusNextActionReturnType = StatusAndActionReturnTypeDefault;

  @computed()
  public get action(): StatusSubStatusNextActionReturnType {
    return this._action;
  }

  @afterFetch()
  public static async afterFetchHook(
    customerRegistrations: CustomerRegistration | CustomerRegistration[],
  ): Promise<void> {
    if (Array.isArray(customerRegistrations)) {
      for (const customerRegistration of customerRegistrations) {
        customerRegistration._action = Object.assign(customerRegistration.action, {
          screen: this.getActionObject(customerRegistration.status).screen,
        });
      }
    } else if (customerRegistrations) {
      customerRegistrations._action = Object.assign(customerRegistrations._action, {
        screen: this.getActionObject(customerRegistrations.status).screen,
      });
    }
  }

  @afterFind()
  public static async afterFindHook(
    customerRegistrations: CustomerRegistration | CustomerRegistration[],
  ): Promise<void> {
    if (Array.isArray(customerRegistrations)) {
      for (const customerRegistration of customerRegistrations) {
        customerRegistration._action = Object.assign(customerRegistration.action, {
          screen: this.getActionObject(customerRegistration.status).screen,
        });
      }
    } else if (customerRegistrations) {
      customerRegistrations._action = Object.assign(customerRegistrations._action, {
        screen: this.getActionObject(customerRegistrations.status).screen,
      });
    }
  }

  private static getActionObject(registrationStatus: RegistrationStatusEnum): StatusSubStatusNextActionReturnType {
    const action = StatusAndActionReturnTypeDefault;
    const skipBureauFlow =
      Utils.skipBureau &&
      [
        RegistrationStatusEnum.PAN_ENTERED_FETCH_BUREAU,
        RegistrationStatusEnum.OTP_VERIFIED_CUSTOMER_DASHBOARD,
        RegistrationStatusEnum.BUREAU_FLOW_CONFIRM_MASKED_MOBILE,
      ].includes(registrationStatus);

    if (action === StatusAndActionReturnTypeDefault) {
      action.screen = skipBureauFlow
        ? RegistrationScreenEnum.ONBOARDING_OTP_SCREEN
        : CustomerRegistrationScreenMappings[registrationStatus] ?? null;
    }

    return action;
  }
}
