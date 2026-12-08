import { schema, rules } from '@ioc:Adonis/Core/Validator';

import AppVersion from 'App/Models/AppVersion';
import Utils from 'App/Utils/Utils';

export default class AppVersionCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.number.optional([rules.unique({ table: AppVersion.table, column: 'id' })]),
    type: schema.string({ trim: true }, [rules.maxLength(20)]),
    platform: schema.string({ trim: true }, [rules.maxLength(20)]),
    version: schema.string({ trim: true }, [rules.maxLength(20)]),
    versionNumber: schema.number(),
    mandatory: schema.boolean(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.required': 'Type is required',
    'platform.required': 'Platform is required',
    'version.required': 'Version is required',
    'mandatory.required': 'Mandatory is required',
  };
}
