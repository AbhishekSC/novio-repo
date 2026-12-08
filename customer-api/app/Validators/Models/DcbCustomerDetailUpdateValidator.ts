import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export default class DcbCustomerDetailUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    status: schema.enum.optional(Object.values(DcbCustomerStatusEnum)),
    subStatus: schema.string.optional(),
    credilioLeadId: schema.number.optional(),
    simBindingInitiated: schema.boolean.optional(),
    simBindingInitiatedCount: schema.number.optional(),
    simBindingCompleted: schema.boolean.optional(),
    simBindingInfo: schema.object.optional().anyMembers(),
    mpinLocked: schema.boolean.optional(),
    mpinLockedAt: schema.date.optional(),
    simBindingHash: schema.string.nullableAndOptional(),
    simBindingStatus: schema.enum.optional(Object.values(SimBindingStatusEnum)),
    simBindingHashCreatedAt: schema.date.nullableAndOptional(),
    simBindingBindCreatedAt: schema.date.nullableAndOptional(),
    biometricEnabled: schema.boolean.optional(),
    mpinRetryCount: schema.number.optional(),
    mpinLastRetryAt: schema.date.optional(),
    mpinSetup: schema.boolean.optional(),
    isMpinValidated: schema.boolean.optional(),
    isVirtualCardActivated: schema.boolean.optional(),
    virtualCardActivationDate: schema.date.optional(),
    bankApplicationReferenceNo: schema.string.optional(),
    meta: schema.object.optional().anyMembers(),
    dcbSpenseCreatedAt: schema.date.nullableAndOptional(),
    cardIssued: schema.boolean.optional(),
    dcbSpenseDeviceBindingStatus: schema.boolean.optional(),
    cardId: schema.string.optional(),
    cardIssuedDate: schema.date.optional(),
    creditCardUtilization: schema.number.optional(),
    creditCardThreshold: schema.number.optional(),
    journeyType: schema.enum.optional(Object.values(SpenseJourneyTypeEnum)),
    source: schema.enum.optional(Object.values(CustomerLeadSourceTypeEnum)),
    creditCardClosureInitiated: schema.boolean.optional(),
    creditCardClosureInitiatedAt: schema.date.optional(),
    creditCardClosureWithdraw: schema.boolean.optional(),
    creditCardClosureWithdrawAt: schema.date.optional(),
    isSummaryReprocessed: schema.boolean.optional(),
    isTransactionLedgerReprocessed: schema.boolean.optional(),
    creditCardVariant: schema.enum.optional(Object.values(SecuredCreditCardVariantEnum)),
    entityId: schema.string.optional(),
    gclId: schema.string.optional({ trim: true }),
    homeJourneyExperience: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'source.enum': 'Please enter a valid source',
    'status.enum': 'Please enter a valid status',
    'subStatus.enum': 'Please enter a valid sub status',
    'simBindingInfo.ipAddress.ip': 'ip must be a valid IP Address',
    'journeyType.enum': 'Enter a valid journey type',
  };
}
