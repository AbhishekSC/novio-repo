/* eslint-disable prettier/prettier */
import { schema, CustomMessages, rules } from '@ioc:Adonis/Core/Validator';

export default class CheckNegativeListValidator {
  constructor(private inputData: Record<string, unknown>) {}

  public schema = schema.create({
    // Required fields
    isIndividual: schema.string({ trim: true }, [rules.regex(/^[YN]$/)]),
    isExisting: schema.string({ trim: true }, [rules.regex(/^[YN]$/)]),

    // Conditional required fields for Individual
    firstName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    lastName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    dateOfBirth: schema.string.optional({ trim: true }, [
      rules.regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
    ]),
    pincode: schema.string.optional({ trim: true }, [rules.maxLength(6)]),
    cityCode: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    countryCode: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    nationality: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    residingCountry: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    residingGeography: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    networth: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    nre: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    politicallyExposedPerson: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    relatedToPEPpersons: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    occupationType: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    monthlyIncome: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    // Conditional required fields for Non-Individual
    gstn: schema.string.optional({ trim: true }, [rules.maxLength(30)]),
    dateOfIncorporation: schema.string.optional({ trim: true }, [rules.regex(/^\d{4}-\d{2}-\d{2}$/)]),
    placeOfIncorporation: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    entityFirstName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    countryOfTaxation: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    typeOfLegalEntity: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    revenue: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    beneficialOwnership: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    industryCode: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    modeOfOperations: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    // Optional fields
    customerId: schema.string.optional({ trim: true }, [rules.maxLength(17)]),
    middleName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    telephoneMobile: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    alternateNo: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    landlineNo: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
    emailId: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    telephoneOffice: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    telephoneResidence: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    // Family Info
    fatherFirstName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    fatherMiddleName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    fatherLastName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    motherFirstName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    motherMiddleName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    motherLastName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    guardianFirstName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    guardianMiddleName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    guardianLastName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),

    // Entity Info
    organizationName: schema.string.optional({ trim: true }, [rules.maxLength(100)]),
    entitySecondName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    entityThirdName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    entityLastName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),
    directorName: schema.string.optional({ trim: true }, [rules.maxLength(80)]),

    // Address
    addressLine1: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    addressLine2: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    addressLine3: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    stateCode: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    branchCode: schema.string.optional({ trim: true }, [rules.maxLength(6)]),

    // Identity Documents
    pan: schema.string.optional({ trim: true }, [rules.maxLength(10)]),
    aadhaarNo: schema.string.optional({ trim: true }, [rules.maxLength(12)]),
    passportNo: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    voterId: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    drivingLicenseNo: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    nrega: schema.string.optional({ trim: true }, [rules.maxLength(40)]),
    nprId: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    documentId: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    // Business Identifiers
    din: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    udyamRC: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    cin: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    leiNo: schema.string.optional({ trim: true }, [rules.maxLength(50)]),

    // Other
    customerType: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    accOrCustomerVintage: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    productsAndServices: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    accountStatus: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    modeOfACopening: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    id: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    accountNo: schema.string.optional({ trim: true }, [rules.maxLength(15)]),
  });

  public messages: CustomMessages = {
    'isIndividual.required': 'isIndividual is required (Y/N)',
    'isIndividual.regex': 'isIndividual must be Y or N',
    'isExisting.required': 'isExisting is required (Y/N)',
    'isExisting.regex': 'isExisting must be Y or N',
    'dateOfBirth.regex': 'Date of birth must be in YYYY-MM-DD format',
    'dateOfIncorporation.regex': 'Date of incorporation must be in YYYY-MM-DD format',
    '*.maxLength': '{{ field }} must not exceed {{ options.maxLength }} characters',
  };

  public get data(): Record<string, unknown> {
    return this.inputData;
  }
}
