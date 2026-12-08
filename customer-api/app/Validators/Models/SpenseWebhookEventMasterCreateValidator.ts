import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class SpenseWebhookEventMasterCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    name: schema.string(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'name.required': 'Name is required',
  };
}
