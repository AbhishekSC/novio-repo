import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class IobVkycWebhookTokenCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    token: schema.string.optional(),
    expiresAt: schema.date.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
