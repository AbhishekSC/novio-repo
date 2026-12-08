import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class ResetMpinRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    confirmPan: schema.string([rules.pan()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'confirmPan.required': 'PAN is required',
    'confirmPan.pan': 'Please enter valid PAN',
  };
}
