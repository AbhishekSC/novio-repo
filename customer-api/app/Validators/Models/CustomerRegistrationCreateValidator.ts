import { schema, rules } from '@ioc:Adonis/Core/Validator';

import { AppPlatform, BureauJourneyTypeEnum, BureauStatusEnum } from 'Contracts/enums/Core';
import { RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';
import { DiscoveryScreenSelectedLenderEnum } from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';

export default class CustomerRegistrationCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number([rules.phone()]),
    hash: schema.string({ trim: true }),
    pan: schema.string.optional({ trim: true }, [rules.pan()]),
    fullName: schema.string.optional({ trim: true }, [rules.name({ maxLength: 150 })]),
    lastName: schema.string.optional({ trim: true }, [rules.name({ maxLength: 23 })]),
    deviceId: schema.string.optional({ trim: true }),
    token: schema.string.optional({ trim: true }),
    status: schema.enum(Object.values(RegistrationStatusEnum)),
    meta: schema.object.optional().members({
      isPanVerified: schema.boolean.optional(),
      isPanTermsAccepted: schema.boolean.optional(),
      panTermsAcceptanceDate: schema.string.optional({ trim: true }),
      panVerifiedDate: schema.string.optional(),
      journeyType: schema.enum.optional(Object.values(BureauJourneyTypeEnum)),
      bureauStatus: schema.enum.optional(Object.values(BureauStatusEnum)),
      bureauConsentSentAt: schema.string.optional({ trim: true }),
      bureauOtpVerified: schema.boolean.optional(),
      isBureauMaskedMobile: schema.boolean.optional(),
      bureauJourneyInitiated: schema.boolean.optional(),
      confirmedMismatchedMobile: schema.number.optional([rules.phone()]),
      mismatchedMobileVerifyCount: schema.number.optional(),
      fetchBureauFromCredilio: schema.boolean.optional(),
      deviceData: schema.object.optional().members({
        token: schema.string.optional({ trim: true }, [rules.maxLength(250)]),
        deviceId: schema.string({ trim: true }, [rules.maxLength(50)]),
        platform: schema.enum(Object.values(AppPlatform)),
        deviceInfo: schema.object.optional().anyMembers(),
        androidId: schema.string.optional(),
        androidSetId: schema.string.optional(),
        androidAdvId: schema.string.optional(),
        appInstanceId: schema.string.optional(),
      }),
      credilioCustomerProfile: schema.object.nullableAndOptional().anyMembers(),
      utmOrgCode: schema.string.optional(),
      onboardingLenderDeeplinkAssignment: schema.enum.optional(Object.values(OnboardingLenderDeeplinkAssignmentEnum)),
      referralCode: schema.string.optional({ trim: true }),
      discoveryScreenSelectedLender: schema.enum.nullableAndOptional([
        ...Object.values(LenderEnum),
        ...Object.values(DiscoveryScreenSelectedLenderEnum),
      ]),
    }),
    deviceDetail: schema.object.optional().anyMembers(),
  });

  public messages = {
    'mobile.required': 'Mobile number is required',
    'mobile.unique': 'Mobile number already in use',
    'hash.required': 'Hash is required',
    'fullName.name': 'Enter a valid Name',
    'lastName.name': 'Enter a valid Last Name',
    'token.required': 'Token is required',
    'status.required': 'status is required',
    'deviceId.required': 'Device ID is required',
    'status.enum': 'Please enter a valid Status',
  };
}
