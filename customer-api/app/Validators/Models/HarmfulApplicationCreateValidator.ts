import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';

export default class HarmfulApplicationCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    applicationId: schema.string({ trim: true }),
    action: schema.enum(Object.values(SecurityActionEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'applicationId.required': 'Application id is required',
    'action.required': 'Please define action',
    'action.enum': 'Please define a valid action',
  };
}
