import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class MixpanelProfileValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    token: schema.string(),
    distinctId: schema.string({ trim: true }, [rules.maxLength(50)]),
    profileData: schema.object().anyMembers(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'distinctId.required': 'A distinct ID is required for Mixpanel profile.',
    'profileData.required': 'Profile data is required.',
    'token.required': 'Token is required for Mixpanel profile.',
  };
}
