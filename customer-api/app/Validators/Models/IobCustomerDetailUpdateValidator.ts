import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import { IobEmploymentTypeEnum } from 'Contracts/enums/Iob';

export default class IobCustomerDetailUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerId: schema.number.optional(),
    code: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(20)]),
    mobile: schema.number.optional([rules.phone()]),
    pan: schema.string.optional({ trim: true }, [rules.pan({ individualOnly: true })]),
    email: schema.string.optional({ trim: true }, [rules.email(), rules.normalizeEmail({ gmailRemoveDots: false })]),
    status: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    fullName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    lastName: schema.string.optional({ trim: true }),
    birthDate: schema.date.optional({ format: 'yyyy-MM-dd' }),
    gender: schema.enum.optional(Object.values(GenderEnum)),
    subStatus: schema.string.nullableAndOptional({ trim: true }, [rules.maxLength(100)]),
    credilioLeadId: schema.number.optional(),
    cardIssued: schema.boolean.optional(),
    cardIssuedDate: schema.date.optional({ format: 'yyyy-MM-dd' }),
    virtualCardActivated: schema.boolean.optional(),
    cardActivationDate: schema.date.optional(),
    rejectedDate: schema.date.optional({ format: 'yyyy-MM-dd' }),
    bankApplicationReferenceNo: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    meta: schema.object.optional().anyMembers(),
    maritalStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    spouseName: schema.string.nullableAndOptional({ trim: true }, [rules.name(), rules.maxLength(100)]),
    fatherName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    motherName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    religion: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    socialStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    permanentAddress: schema.object.optional().members({
      addressLine1: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
      addressLine2: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
      city: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
      state: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
      pincode: schema.string.optional({ trim: true }, [rules.pincode()]),
    }),
    communicationAddress: schema.object.optional().members({
      addressLine1: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
      addressLine2: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
      city: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
      state: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
      pincode: schema.string.optional({ trim: true }, [rules.pincode()]),
    }),
    nomineeFullName: schema.string.optional({ trim: true }, [rules.name(), rules.maxLength(100)]),
    nomineeBirthDate: schema.date.optional({ format: 'yyyy-MM-dd' }),
    relationshipWithNominee: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    nomineeAddress: schema.object.optional().members({
      addressLine1: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
      addressLine2: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
      city: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
      state: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
      pincode: schema.string.optional({ trim: true }, [rules.pincode()]),
    }),
    nameOnCard: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    employmentType: schema.enum.optional(Object.values(IobEmploymentTypeEnum)),
    sourceOfIncome: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    monthlySalary: schema.number.optional(),
    annualIncome: schema.number.optional(),
    highestQualification: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    termsAndConditionDate: schema.date.optional({ format: 'yyyy-MM-dd' }),
    // Sim Binding fields
    simBindingInitiated: schema.boolean.optional(),
    simBindingInitiatedCount: schema.number.optional(),
    simBindingCompleted: schema.boolean.optional(),
    simBindingInfo: schema.object.optional().anyMembers(),
    simBindingHash: schema.string.optional({ trim: true }, [rules.maxLength(255)]),
    simBindingStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    simBindingHashCreatedAt: schema.date.optional(),
    simBindingBindCreatedAt: schema.date.optional(),
    biometricEnabled: schema.boolean.optional(),
    // MPIN fields
    mpinRetryCount: schema.number.optional(),
    mpinLastRetryAt: schema.date.nullableAndOptional(),
    mpinLocked: schema.boolean.optional(),
    mpinLockedAt: schema.date.optional(),
    mpinSetup: schema.boolean.optional(),
    isMpinValidated: schema.boolean.optional(),
    mpinResetCount: schema.number.optional(),
    mpinLastResetAt: schema.date.optional(),
    mpinResetLocked: schema.boolean.optional(),
    mpinResetLockedAt: schema.date.optional(),
    mpinPanRetryCount: schema.number.optional(),
    mpinPanLastRetryAt: schema.date.optional(),
    mpinPanLocked: schema.boolean.optional(),
    mpinPanLockedAt: schema.date.optional(),
    creditCardVariant: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    creditCardUtilization: schema.number.optional(),
    isPurged: schema.boolean.optional(),
    cardClosed: schema.boolean.optional(),
    cardClosedDate: schema.date.optional(),
    cardCreationAccountNo: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
