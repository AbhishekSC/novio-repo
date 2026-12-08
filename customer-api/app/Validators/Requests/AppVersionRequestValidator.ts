import { rules, schema } from '@ioc:Adonis/Core/Validator';
import { AppType } from 'App/Models/AppVersion';
import Utils from 'App/Utils/Utils';
import { AppPlatform } from 'Contracts/enums/Core';

export default class AppVersionRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    platform: schema.enum(Object.values(AppPlatform)),
    version: schema.string({ trim: true }, [rules.maxLength(20)]),
    sdkVersion: schema.number.optional([rules.unsigned()]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.required': 'Type is required',
    'platform.required': 'Platform is requires',
    'platform.enum': `Please provide valid Platform: [${Object.values(AppType).join(', ')}]`,
    'version.required': 'Version is required',
  };
}
