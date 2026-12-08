import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import Utils from 'App/Utils/Utils';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';
import { CredilioGildStatusEnum, CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export default class SbmCustomerDetailsCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.unique({ table: SbmCustomerDetail.table, column: SbmCustomerDetail.columnName('customerId') }),
      rules.exists({ table: Customer.table, column: Customer.columnName('id') }),
    ]),
    email: schema.string.optional({ trim: true }, [rules.email()]),
    mobile: schema.number([
      rules.unique({ table: SbmCustomerDetail.table, column: SbmCustomerDetail.columnName('mobile') }),
    ]),
    status: schema.enum(Object.values(CredilioGildStatusEnum)),
    subStatus: schema.string.optional(),
    termsAndConditions: schema.boolean(),
    termsAndConditionDate: schema.date(),
    credilioLeadId: schema.number(),
    simBindingInitiated: schema.boolean.optional(),
    simBindingInitiatedCount: schema.number.optional(),
    simBindingCompleted: schema.boolean.optional(),
    simBindingInfo: schema.object.optional().anyMembers(),
    simBindingHash: schema.string.optional(),
    simBindingHashCreatedAt: schema.date.nullableAndOptional(),
    simBindingBindCreatedAt: schema.date.nullableAndOptional(),
    biometricEnabled: schema.boolean.optional(),
    mpinRetryCount: schema.number.optional(),
    mpinLastRetryAt: schema.date.optional(),
    mpinLocked: schema.boolean.optional(),
    mpinLockedAt: schema.date.optional(),
    isMpinValidated: schema.boolean.optional(),
    isVirtualCardActivated: schema.boolean.optional(),
    virtualCardActivationDate: schema.date.optional(),
    hasSetupMpin: schema.boolean.optional(),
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
    spenseCreatedAt: schema.string.nullableAndOptional(),
    cardIssuedDate: schema.date.optional(),
    spenseDeviceBindingStatus: schema.boolean.optional(),
    creditCardUtilization: schema.number.optional(),
    creditCardThreshold: schema.number.optional(),
    journeyType: schema.enum(Object.values(SpenseJourneyTypeEnum)),
    meta: schema.object.optional().anyMembers(),
    source: schema.enum.optional(Object.values(CustomerLeadSourceTypeEnum)),
    creditCardClosureInitiated: schema.boolean.optional(),
    creditCardClosureInitiatedAt: schema.date.optional(),
    creditCardClosureWithdraw: schema.boolean.optional(),
    creditCardClosureWithdrawAt: schema.date.optional(),
    isSummaryReprocessed: schema.boolean.optional(),
    isTransactionLedgerReprocessed: schema.boolean.optional(),
    gclId: schema.string.optional(),
    isPermanentRejected: schema.boolean.optional(),
    homeJourneyExperience: schema.string.optional(),
    sbmVersion: schema.enum.nullableAndOptional(Object.values(SbmVersionEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerId.required': 'Customer Id is required',
    'mobile.required': 'Mobile is required',
    'status.required': 'Status is required',
    'status.enum': 'Please enter a valid status',
    'source.enum': 'Please enter a valid source',
    'termsAndConditions.required': 'Terms and condition is required',
    'termsAndConditionDate.required': 'Terms and Condition is required',
    'subStatus.required': 'Sub status Id is required',
    'journeyType.required': 'Journey type is required',
    'journeyType.enum': 'Enter a valid journey type',
    'email.unique': 'Email already in use. Use another email ID to continue',
  };
}
