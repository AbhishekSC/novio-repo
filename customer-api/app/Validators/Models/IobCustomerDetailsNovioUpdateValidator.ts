import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobCustomerDetailsNovioUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    code: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(20)]),
    mobile: schema.number.optional([rules.phone()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    credilioLeadId: schema.number.optional(),
    status: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    subStatus: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    fdAmount: schema.number.nullableAndOptional(),
    cardIssued: schema.boolean.optional(),
    cardIssuedDate: schema.date.optional(),
    rejectedDate: schema.date.optional(),
    fdPaymentSuccessAt: schema.date.nullableAndOptional(),

    simBindingInitiated: schema.boolean.optional(),
    simBindingInitiatedCount: schema.number.optional(),
    simBindingCompleted: schema.boolean.optional(),
    simBindingInfo: schema.object.optional().anyMembers(),
    simBindingHash: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    simBindingStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    simBindingHashCreatedAt: schema.date.optional(),
    simBindingBindCreatedAt: schema.date.optional(),
    biometricEnabled: schema.boolean.optional(),

    mpinSetup: schema.boolean.optional(),
    isMpinValidated: schema.boolean.optional(),
    mpinRetryCount: schema.number.optional(),
    mpinLastRetryAt: schema.date.nullableAndOptional(),
    mpinLocked: schema.boolean.optional(),
    mpinLockedAt: schema.date.optional(),
    mpinResetCount: schema.number.optional(),
    mpinLastResetAt: schema.date.optional(),
    mpinResetLocked: schema.boolean.optional(),
    mpinResetLockedAt: schema.date.optional(),
    mpinPanRetryCount: schema.number.optional(),
    mpinPanLastRetryAt: schema.date.optional(),
    mpinPanLocked: schema.boolean.optional(),
    mpinPanLockedAt: schema.date.optional(),
    // Card variant / activation fields
    creditCardVariant: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    creditCardUtilization: schema.number.optional(),
    virtualCardActivated: schema.boolean.optional(),
    cardActivationDate: schema.date.optional(),

    isRefundInitiated: schema.boolean.optional(),
    refundInitiatedAt: schema.date.nullableAndOptional(),
    isRefundSuccess: schema.boolean.optional(),
    refundSuccessAt: schema.date.nullableAndOptional(),
    refundFailureAt: schema.date.nullableAndOptional(),

    meta: schema.object.nullableAndOptional().anyMembers(),

    cardClosed: schema.boolean.optional(),
    cardClosedDate: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
