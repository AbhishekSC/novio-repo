import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Customer from 'App/Models/Customer';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import Utils from 'App/Utils/Utils';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export default class DcbCustomerDetailCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number([
      rules.unique({ table: DcbCustomerDetail.table, column: DcbCustomerDetail.columnName('customerId') }),
      rules.exists({ table: Customer.table, column: Customer.columnName('id') }),
    ]),
    email: schema.string.optional({ trim: true }, [
      rules.email(),
      rules.unique({ table: DcbCustomerDetail.table, column: DcbCustomerDetail.columnName('email') }),
    ]),
    mobile: schema.number([
      rules.unique({ table: DcbCustomerDetail.table, column: DcbCustomerDetail.columnName('mobile') }),
    ]),
    status: schema.enum(Object.values(DcbCustomerStatusEnum)),
    subStatus: schema.string.optional({ trim: true }),
    termsAndConditions: schema.boolean(),
    termsAndConditionDate: schema.date(),
    credilioLeadId: schema.number(),
    dcbSpenseUserId: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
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
    isMpinValidated: schema.boolean.optional(),
    isVirtualCardActivated: schema.boolean.optional(),
    virtualCardActivationDate: schema.date.optional(),
    hasSetupMpin: schema.boolean.optional(),
    cardIssued: schema.boolean.optional(),
    cardId: schema.string.optional(),
    dcbSpenseCreatedAt: schema.date.nullableAndOptional(),
    cardIssuedDate: schema.date.optional(),
    dcbSpenseDeviceBindingStatus: schema.boolean.optional(),
    creditCardUtilization: schema.number.optional(),
    creditCardThreshold: schema.number.optional(),
    journeyType: schema.enum(Object.values(SpenseJourneyTypeEnum)),
    mpinLocked: schema.boolean.optional(),
    mpinLockedAt: schema.date.optional(),
    meta: schema.object.optional().anyMembers(),
    source: schema.enum.optional(Object.values(CustomerLeadSourceTypeEnum)),
    creditCardClosureInitiated: schema.boolean.optional(),
    creditCardClosureInitiatedAt: schema.date.optional(),
    creditCardClosureWithdraw: schema.boolean.optional(),
    creditCardClosureWithdrawAt: schema.date.optional(),
    isSummaryReprocessed: schema.boolean.optional(),
    isTransactionLedgerReprocessed: schema.boolean.optional(),
    creditCardVariant: schema.enum(Object.values(SecuredCreditCardVariantEnum)),
    entityId: schema.string.optional(),
    gclId: schema.string.optional({ trim: true }),
    homeJourneyExperience: schema.string.optional(),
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
    'subStatus.enum': 'Please enter a valid sub status',
    'email.unique': 'Email is already in use',
    'journeyType.required': 'Journey type is required',
    'journeyType.enum': 'Enter a valid journey type',
    'dcbSpenseUserId.string': 'Enter a valid DCB prospect Id',
  };
}
