import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';

export default class YesBankCustomerDetailUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.number.optional([rules.phone()]),
    applicationReferenceNumber: schema.number.optional(),
    rupayCardApplicationReferenceNumber: schema.number.optional(),
    productCode: schema.string.optional([rules.maxLength(50)]),
    isConsentVerified: schema.boolean.optional(),
    isRupayCardConsentVerified: schema.boolean.optional(),
    consentDate: schema.date.optional(),
    rupayCardConsentDate: schema.date.optional(),
    isCardActivated: schema.boolean.optional(),
    isRupayCardActivated: schema.boolean.optional(),
    cardActivationDate: schema.date.optional(),
    rupayCardActivationDate: schema.date.optional(),
    consentId: schema.string.optional([rules.maxLength(250)]),
    rupayCardConsentId: schema.string.optional([rules.maxLength(250)]),
    customerKey: schema.string.optional([rules.maxLength(250)]),
    rupayCardCustomerKey: schema.string.optional([rules.maxLength(250)]),
    accountKey: schema.string.optional([rules.maxLength(250)]),
    rupayCardAccountKey: schema.string.optional([rules.maxLength(250)]),
    resumeLink: schema.string.optional(),
    customerId: schema.number.optional(),
    status: schema.enum.optional(Object.values(YesCustomerStatusEnum)),
    isCardIssued: schema.boolean.optional(),
    isRupayCardIssued: schema.boolean.optional(),
    cardIssuedDate: schema.date.optional(),
    rupayCardIssuedDate: schema.date.optional(),
    source: schema.string.optional(),
    termsAndCondition: schema.boolean.optional(),
    termsAndConditionDate: schema.date.optional(),
    meta: schema.object.optional().anyMembers(),
    creditCardVariant: schema.enum.optional(Object.values(SecuredCreditCardVariantEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobileNumber.mobile': 'Please provide a valid mobile number',
    'productCode.maxLength': 'Product Code can not exceed {{ options.maxLength }} characters',
    'consentType.maxLength': 'Consent Type can not exceed {{ options.maxLength }} characters',
    'consentId.maxLength': 'Consent Id can not exceed {{ options.maxLength }} characters',
    'rupayCardConsentId.maxLength': 'Rupay Card Consent Id can not exceed {{ options.maxLength }} characters',
    'customerKey.maxLength': 'Customer Key can not exceed {{ options.maxLength }} characters',
    'rupayCardCustomerKey.maxLength': 'Rupay Card Customer Key can not exceed {{ options.maxLength }} characters',
    'accountKey.maxLength': 'Account Key can not exceed {{ options.maxLength }} characters',
    'rupayCardAccountKey.maxLength': 'Rupay Card Account Key can not exceed {{ options.maxLength }} characters',
  };
}
