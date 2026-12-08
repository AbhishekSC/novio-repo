import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class PromoCoinsNotificationStatusUpdatedRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    hasViewed: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'hasViewed.required': 'Please mention that the notification has been viewed or not',
  };
}
