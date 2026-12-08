import { schema, rules } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    residenceState: schema.string({ trim: true }, [rules.maxLength(20)]),
    residenceCountry: schema.string({ trim: true }, [rules.maxLength(16)]),
    empId: schema.string.optional({ trim: true }, [rules.maxLength(10)]),
    fatherName: schema.string({ trim: true }, [rules.maxLength(40)]),
    sanctionedLim: schema.string({ trim: true }, [rules.maxLength(8)]),
    solId: schema.string({ trim: true }, [rules.maxLength(8)]),
    gender: schema.enum(['M', 'F'] as const),
    employeeCountery: schema.string.optional({ trim: true }, [rules.maxLength(40)]),
    applicationNo: schema.string({ trim: true }, [rules.maxLength(40)]),
    sourcePF: schema.string.optional({ trim: true }, [rules.maxLength(16)]),
    employeeCity: schema.string.optional({ trim: true }, [rules.maxLength(45)]),
    custAccountNo: schema.string({ trim: true }, [rules.maxLength(16)]),
    nameOnCard: schema.string({ trim: true }, [rules.maxLength(19)]),
    accountNo: schema.string.optional({ trim: true }),
    custId: schema.string({ trim: true }, [rules.maxLength(25)]),
    amtToPay: schema.string.optional({ trim: true }, [rules.maxLength(1)]),
    pan: schema.string({ trim: true }, [rules.maxLength(10)]),
    email: schema.string({ trim: true }, [rules.email(), rules.maxLength(50)]),
    residencePincode: schema.string({ trim: true }, [rules.maxLength(6)]),
    nameOfOrg: schema.string.optional({ trim: true }, [rules.maxLength(40)]),
    employeePincode: schema.string.optional({ trim: true }, [rules.maxLength(6)]),
    aadhaarNo: schema.string({ trim: true }, [rules.maxLength(12)]),
    motherMaidenName: schema.string({ trim: true }, [rules.maxLength(40)]),
    tokenId: schema.string({ trim: true }, [rules.maxLength(36)]),
    cardSubType: schema.string({ trim: true }, [rules.maxLength(1)]),
    cardType: schema.string({ trim: true }, [rules.maxLength(8)]),
    custName: schema.string({ trim: true }, [rules.maxLength(45)]),
    employeeState: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    billingDate: schema.string({ trim: true }, [rules.maxLength(2)]),
    employeeAddressLine1: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    employeeAddressLine2: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    dob: schema.string({ trim: true }, [rules.maxLength(10)]),
    freeText: schema.string({ trim: true }, [rules.maxLength(30)]),
    custType: schema.string({ trim: true }),
    residenceAddressLine1: schema.string({ trim: true }, [rules.maxLength(80)]),
    residenceAddressLine2: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    residenceCity: schema.string({ trim: true }, [rules.maxLength(45)]),
    preApproved: schema.string.optional({ trim: true }),
    billingAddress: schema.enum(['R', 'O', 'C'] as const),
    maritalStatus: schema.enum(['S', 'M'] as const),
    contactNo: schema.string({ trim: true }, [rules.maxLength(10)]),
    journeyFlag: schema.enum(['B', 'W'] as const),
    source: schema.string.optional({ trim: true }, [rules.maxLength(10)]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
