import { rules, schema } from '@ioc:Adonis/Core/Validator';

import Utils from 'App/Utils/Utils';

export default class AppVersionUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    platform: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    version: schema.string.optional({ trim: true }, [rules.maxLength(20)]),
    versionNumber: schema.number.optional(),
    mandatory: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.required': 'Type is required',
    'platform.required': 'Platform is required',
    'version.required': 'Version is required',
    'mandatory.required': 'Mandatory is required',
  };
}
