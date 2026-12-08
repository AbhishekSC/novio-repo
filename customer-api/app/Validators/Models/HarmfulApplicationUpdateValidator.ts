import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';

export default class HarmfulApplicationUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    applicationId: schema.string.optional({ trim: true }),
    action: schema.enum.optional(Object.values(SecurityActionEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'action.enum': 'Please define a valid action',
  };
}
