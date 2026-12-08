import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';

export default class UpdateYesBankCustomerRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    credilioLeadId: schema.number(),
    mobile: schema.number([rules.phone()]),
    applicationReferenceNumber: schema.number.optional(),
    isCardIssued: schema.boolean.optional(),
    cardIssuedDate: schema.date.optional(),
    status: schema.enum.optional(Object.values(YesCustomerStatusEnum)),
    subStatus: schema.string.optional(),
    techStatus: schema.string.optional(),
    currentValue: schema.string.optional(),
    cardName: schema.string.optional(),
    lenderName: schema.string.optional(),
    cardType: schema.enum.optional(Object.values(YesBankCardTypeEnum)),
    leadDate: schema.string.optional(),
    advisorCode: schema.string.optional(),
    assignedAdvisor: schema.string.optional(),
    organizationCode: schema.string.optional(),
    organizationName: schema.string.optional(),
    currentRelationshipManagerName: schema.string.optional(),
    regionalSalesManagerName: schema.string.optional(),
    channelName: schema.string.optional(),
    submitDate: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
