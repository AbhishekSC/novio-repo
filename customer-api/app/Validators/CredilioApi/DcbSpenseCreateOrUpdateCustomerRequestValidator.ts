import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { CustomerEmploymentTypeEnum, EmailSourceEnum } from 'Contracts/enums/Customer';
import { GenderEnum } from 'Contracts/enums/GenderEnum';
import { CustomerLeadSourceTypeEnum } from 'Contracts/enums/SbmSpense';

export default class DcbSpenseCreateOrUpdateCustomerRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    mobile: schema.string({ trim: true }, [rules.phone()]),
    pan: schema.string({ trim: true }, [rules.pan({ individualOnly: true })]),
    fullName: schema.string({ trim: true }, [rules.alpha({ allow: ['space'] })]),
    employmentType: schema.enum.optional(Object.values(CustomerEmploymentTypeEnum)),
    netMonthlySalary: schema.number.optional(),
    annualIncome: schema.number.optional(),
    birthDate: schema.string(),
    gender: schema.enum.optional(Object.values(GenderEnum)),
    pincode: schema.number.optional([rules.pincode()]),
    credilioCustomerId: schema.number.optional(),
    utmSource: schema.string.optional(),
    utmCampaign: schema.string.optional(),
    leadDate: schema.date.optional(),
    source: schema.enum.optional(Object.values(CustomerLeadSourceTypeEnum)),
    email: schema.string({ trim: true }, [rules.email()]),
    emailSource: schema.enum(Object.values(EmailSourceEnum)),
    credilioLeadId: schema.number(),
    resumeLink: schema.string({ trim: true }, [rules.url()]),
    organizationName: schema.string.optional(),
    channelName: schema.string.optional(),
    assignedAdvisor: schema.string.optional(),
    webSource: schema.string.optional(),
    deviceInfo: schema.object.optional().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'mobile.required': 'Mobile is required',
    'mobile.phone': 'Enter a valid mobile number',
    'pan.pan': 'Enter a valid pan',
    'fullName.required': 'Full name is required',
    'fullName.alpha': 'Full name should contain only alphabet and space',
    'employmentType.enum': 'Please provide valid employment type',
    'gender.enum': 'Please provide valid gender type',
    'pincode.pincode': 'Enter a valid pincode',
    'source.enum': 'Please provide a valid source',
  };
}
