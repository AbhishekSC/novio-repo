import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { EmailSourceEnum } from 'Contracts/enums/Customer';

export default class SbmLeadCreateRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    customerCode: schema.string(),
    email: schema.string({ trim: true }, [rules.email()]),
    emailSource: schema.enum(Object.values(EmailSourceEnum)),
    credilioLeadId: schema.number(),
    resumeLink: schema.string({ trim: true }, [rules.url()]),
    leadDate: schema.date.optional(),
    source: schema.string.optional(),
    organizationName: schema.string.optional(),
    channelName: schema.string.optional(),
    gclId: schema.string.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'customerCode.required': 'Customer code is required',
    'email.required': 'Email is required',
    'email.email': 'Enter a valid email',
    'credilioLeadId.required': 'Credilio lead id required',
    'emailSource.required': 'Email source is required',
    'emailSource.enum': 'Enter a valid email source',
    'resumeLink.required': 'Resume link is required',
    'resumeLink.url': 'Enter a valid url',
  };
}
