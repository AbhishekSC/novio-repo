import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { GoogleApiStepEnum } from 'Contracts/enums/DeviceSecurity';

export default class GoogleApiRequestResponseLogUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    deviceId: schema.string.optional({ trim: true }, [rules.maxLength(150)]),
    step: schema.enum.optional(Object.values(GoogleApiStepEnum)),
    request: schema.object.optional().anyMembers(),
    requestRaw: schema.string.optional({ trim: true }),
    response: schema.object.optional().anyMembers(),
    responseRaw: schema.string.optional({ trim: true }),
    errorDetails: schema.object.optional().anyMembers(),
    responseTime: schema.number.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
