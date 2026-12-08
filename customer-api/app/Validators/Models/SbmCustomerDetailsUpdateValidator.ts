import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';
import { CredilioGildStatusEnum, CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export default class SbmCustomerDetailsUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    mobile: schema.number.optional(),
    status: schema.enum.optional(Object.values(CredilioGildStatusEnum)),
    subStatus: schema.string.optional(),
    termsAndConditions: schema.boolean.optional(),
    termsAndConditionDate: schema.date.optional(),
    credilioLeadId: schema.number.optional(),
    simBindingInitiated: schema.boolean.optional(),
    simBindingInitiatedCount: schema.number.optional(),
    simBindingCompleted: schema.boolean.optional(),
    simBindingInfo: schema.object.optional().anyMembers(),
    simBindingHash: schema.string.nullableAndOptional(),
    simBindingHashCreatedAt: schema.date.nullableAndOptional(),
    simBindingBindCreatedAt: schema.date.nullableAndOptional(),
    biometricEnabled: schema.boolean.optional(),
    mpinRetryCount: schema.number.optional(),
    mpinLastRetryAt: schema.date.optional(),
    mpinLocked: schema.boolean.optional(),
    mpinLockedAt: schema.date.optional(),
    hasSetupMpin: schema.boolean.optional(),
    isMpinValidated: schema.boolean.optional(),
    isVirtualCardActivated: schema.boolean.optional(),
    virtualCardActivationDate: schema.date.optional(),
    mpinResetCount: schema.number.optional(),
    mpinLastResetAt: schema.date.optional(),
    mpinResetLocked: schema.boolean.optional(),
    mpinResetLockedAt: schema.date.optional(),
    mpinPanRetryCount: schema.number.optional(),
    mpinPanLastRetryAt: schema.date.optional(),
    mpinPanLocked: schema.boolean.optional(),
    mpinPanLockedAt: schema.date.optional(),
    cardIssued: schema.boolean.optional(),
    cardId: schema.string.optional(),
    entityId: schema.string.optional(),
    email: schema.string.optional({ trim: true }, [rules.email()]),
    spenseCreatedAt: schema.string.nullableAndOptional(),
    cardIssuedDate: schema.date.optional(),
    spenseDeviceBindingStatus: schema.boolean.optional(),
    creditCardUtilization: schema.number.optional(),
    creditCardThreshold: schema.number.optional(),
    journeyType: schema.enum.optional(Object.values(SpenseJourneyTypeEnum)),
    meta: schema.object.optional().anyMembers(),
    source: schema.enum.optional(Object.values(CustomerLeadSourceTypeEnum)),
    creditCardClosureInitiated: schema.boolean.optional(),
    creditCardClosureInitiatedAt: schema.date.nullableAndOptional(),
    creditCardClosureWithdraw: schema.boolean.optional(),
    creditCardClosureWithdrawAt: schema.date.nullableAndOptional(),
    isSummaryReprocessed: schema.boolean.optional(),
    isTransactionLedgerReprocessed: schema.boolean.optional(),
    gclId: schema.string.optional(),
    createdAt: schema.date.optional(),
    isPermanentRejected: schema.boolean.optional(),
    homeJourneyExperience: schema.string.optional(),
    sbmVersion: schema.enum.nullableAndOptional(Object.values(SbmVersionEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'source.enum': 'Please enter a valid source',
    'status.enum': 'Please enter a valid status',
    'simBindingInfo.ipAddress.ip': 'ip must be a valid IP Address',
    'journeyType.enum': 'Enter a valid journey type',
    'email.unique': 'Email already in use. Use another email ID to continue',
  };
}
