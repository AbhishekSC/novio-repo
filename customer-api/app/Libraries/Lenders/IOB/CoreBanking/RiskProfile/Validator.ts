import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    firstName: schema.string({ trim: true }),
    lastName: schema.string.optional({ trim: true }),
    dateOfBirth: schema.string({ trim: true }), // Format: YYYY-MM-DD
    emailId: schema.string.optional({ trim: true }),
    pan: schema.string.optional({ trim: true }, [rules.pan()]),
    aadhaarNo: schema.string.optional({ trim: true }),
    telephoneMobile: schema.string({ trim: true }, [rules.mobile()]),
    // Address
    addressLine1: schema.string({ trim: true }, [rules.maxLength(50)]),
    addressLine2: schema.string.optional({ trim: true }, [rules.maxLength(50)]),
    cityCode: schema.string({ trim: true }),
    stateCode: schema.string({ trim: true }),
    pincode: schema.string({ trim: true }, [rules.minLength(6), rules.maxLength(6)]),
    countryCode: schema.string.optional({ trim: true }),
    // Occupation & Income
    occupationType: schema.string.optional({ trim: true }),
    monthlyIncome: schema.string.optional({ trim: true }),
    revenue: schema.string.optional({ trim: true }),
    networth: schema.string.optional({ trim: true }),
    // Business Info
    industryCode: schema.string.optional({ trim: true }),
    gstn: schema.string.optional({ trim: true }),
    productsAndServices: schema.string.optional({ trim: true }),
    typeOfLegalEntity: schema.string.optional({ trim: true }),
    dateOfIncorporation: schema.string.optional({ trim: true }),
    placeOfIncorporation: schema.string.optional({ trim: true }),
    // PEP & Risk
    politicallyExposedPerson: schema.string.optional({ trim: true }),
    relatedToPEPpersons: schema.string.optional({ trim: true }),
    beneficialOwnership: schema.string.optional({ trim: true }),
    // Other Info
    nationality: schema.string.optional({ trim: true }),
    residingCountry: schema.string.optional({ trim: true }),
    countryOfTaxation: schema.string.optional({ trim: true }),
    nre: schema.string.optional({ trim: true }),
    modeOfACopening: schema.string.optional({ trim: true }),
    modeOfOperations: schema.string.optional({ trim: true }),
    isIndividual: schema.string.optional({ trim: true }),
    isExisting: schema.string.optional({ trim: true }),
    customerId: schema.string.optional({ trim: true }),
    // Family Info
    fatherFirstName: schema.string.optional({ trim: true }),
    fatherMiddleName: schema.string.optional({ trim: true }),
    fatherLastName: schema.string.optional({ trim: true }),
    motherFirstName: schema.string.optional({ trim: true }),
    motherMiddleName: schema.string.optional({ trim: true }),
    motherLastName: schema.string.optional({ trim: true }),
    guardianFirstName: schema.string.optional({ trim: true }),
    guardianMiddleName: schema.string.optional({ trim: true }),
    guardianLastName: schema.string.optional({ trim: true }),
    // Entity Info
    entityFirstName: schema.string.optional({ trim: true }),
    entitySecondName: schema.string.optional({ trim: true }),
    entityThirdName: schema.string.optional({ trim: true }),
    entityLastName: schema.string.optional({ trim: true }),
    organizationName: schema.string.optional({ trim: true }),
    directorName: schema.string.optional({ trim: true }),
    din: schema.string.optional({ trim: true }),
    cin: schema.string.optional({ trim: true }),
    leiNo: schema.string.optional({ trim: true }),
    // Other IDs
    voterId: schema.string.optional({ trim: true }),
    passportNo: schema.string.optional({ trim: true }),
    drivingLicenseNo: schema.string.optional({ trim: true }),
    nprId: schema.string.optional({ trim: true }),
    nrega: schema.string.optional({ trim: true }),
    documentId: schema.string.optional({ trim: true }),
    // Phone numbers
    telephoneResidence: schema.string.optional({ trim: true }),
    telephoneOffice: schema.string.optional({ trim: true }),
    landlineNo: schema.string.optional({ trim: true }),
    alternateNo: schema.string.optional({ trim: true }),
    // Other
    branchCode: schema.string.optional({ trim: true }),
    accountStatus: schema.string.optional({ trim: true }),
    accOrCustomerVintage: schema.string.optional({ trim: true }),
    residingGeography: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'firstName.required': 'First name is required',
    'dateOfBirth.required': 'Date of birth is required',
    'telephoneMobile.required': 'Mobile number is required',
    'addressLine1.required': 'Address line 1 is required',
    'cityCode.required': 'City code is required',
    'stateCode.required': 'State code is required',
    'pincode.required': 'Pincode is required',
  };
}
