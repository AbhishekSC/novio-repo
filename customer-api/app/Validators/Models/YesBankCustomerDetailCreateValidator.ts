import { schema, rules } from '@ioc:Adonis/Core/Validator';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import Utils from 'App/Utils/Utils';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';

export default class YesBankCustomerDetailCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    credilioLeadId: schema.number(),
    mobile: schema.number([rules.phone(), rules.unique({ table: YesBankCustomerDetail.table, column: 'mobile' })]),
    applicationReferenceNumber: schema.number.optional(),
    rupayCardApplicationReferenceNumber: schema.number.optional(),
    productCode: schema.string([rules.maxLength(50)]),
    isConsentVerified: schema.boolean.optional(),
    isRupayCardConsentVerified: schema.boolean.optional(),
    consentDate: schema.date.optional(),
    rupayCardConsentDate: schema.date.optional(),
    isCardActivated: schema.boolean.optional(),
    isRupayCardActivated: schema.boolean.optional(),
    cardActivationDate: schema.date.optional(),
    rupayCardActivationDate: schema.date.optional(),
    consentId: schema.string.optional([rules.maxLength(100)]),
    rupayCardConsentId: schema.string.optional([rules.maxLength(250)]),
    customerKey: schema.string.optional([rules.maxLength(100)]),
    rupayCardCustomerKey: schema.string.optional([rules.maxLength(100)]),
    accountKey: schema.string.optional([rules.maxLength(100)]),
    rupayCardAccountKey: schema.string.optional([rules.maxLength(100)]),
    resumeLink: schema.string.nullableAndOptional(),
    customerId: schema.number.optional(),
    status: schema.enum.optional(Object.values(YesCustomerStatusEnum)),
    subStatus: schema.string.optional(),
    isCardIssued: schema.boolean.optional(),
    isRupayCardIssued: schema.boolean.optional(),
    cardIssuedDate: schema.date.optional(),
    rupayCardIssuedDate: schema.date.optional(),
    rejectionDate: schema.date.optional(),
    source: schema.string.optional(),
    termsAndCondition: schema.boolean.optional(),
    termsAndConditionDate: schema.date.optional(),
    meta: schema.object.optional().anyMembers(),
    gclId: schema.string.optional(),
    creditCardVariant: schema.enum.optional(Object.values(SecuredCreditCardVariantEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'id.unique': 'Id is already in use',
    'credilioLeadId.required': 'Credilio Lead Id is required',
    'credilioLeadId.maxLength': 'Credilio Lead Id can not exceed {{ options.maxLength }} characters',
    'mobile.required': 'Mobile Number is required',
    'mobile.mobile': 'Please provide a valid mobile number',
    'mobile.unique': 'Yes Bank Customer already exists for this mobile',
    'productCode.required': 'Product Code is required',
    'productCode.maxLength': 'Product Code can not exceed {{ options.maxLength }} characters',
    'consent.required': 'Consent is required',
    'isCardActivated.required': 'Card Activation status is required',
    'consentId.maxLength': 'Consent Id can not exceed {{ options.maxLength }} characters',
    'rupayCardConsentId.maxLength': 'Rupay Card Consent Id can not exceed {{ options.maxLength }} characters',
    'customerKey.maxLength': 'Customer Key can not exceed {{ options.maxLength }} characters',
    'rupayCardCustomerKey.maxLength': 'Rupay Card Customer Key can not exceed {{ options.maxLength }} characters',
    'accountKey.maxLength': 'Account Key can not exceed {{ options.maxLength }} characters',
    'rupayCardAccountKey.maxLength': 'Rupay Card Account Key can not exceed {{ options.maxLength }} characters',
  };
}
