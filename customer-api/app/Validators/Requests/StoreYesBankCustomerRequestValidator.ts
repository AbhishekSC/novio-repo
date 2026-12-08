import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum } from 'Contracts/enums/Customer';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';

export default class StoreYesBankCustomerRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    credilioLeadId: schema.number(),
    mobile: schema.number([rules.phone()]),
    productCode: schema.string([rules.maxLength(50)]),
    pan: schema.string.optional({ trim: true }, [rules.regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/)]),
    fullName: schema.string({ trim: true }, [rules.alpha({ allow: ['space'] })]),
    netMonthlySalary: schema.number.optional(),
    annualIncome: schema.number.optional(),
    birthDate: schema.string.optional(),
    gender: schema.enum.optional(Object.values(GenderEnum)),
    pincode: schema.number.optional([rules.pincode()]),
    status: schema.enum.optional(Object.values(YesCustomerStatusEnum)),
    employmentType: schema.enum.optional(Object.values(CustomerEmploymentTypeEnum)),
    credilioCustomerId: schema.number.optional(),
    subStatus: schema.string.optional(),
    gclId: schema.string.optional(),
    source: schema.string.optional(),
    creditCardVariant: schema.enum.optional(Object.values(SecuredCreditCardVariantEnum)),
    cardName: schema.string.optional(),
    leadDate: schema.string.optional(),
    advisorCode: schema.string.optional(),
    assignedAdvisor: schema.string.optional(),
    organizationCode: schema.string.optional(),
    organizationName: schema.string.optional(),
    currentRelationshipManagerName: schema.string.optional(),
    regionalSalesManagerName: schema.string.optional(),
    channelName: schema.string.optional(),
    submitDate: schema.string.optional(),
    cardIssuedDate: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
