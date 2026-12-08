import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SbmHeadlessContentKeyEnum } from 'Contracts/enums/SbmHeadless';

export default class SbmHeadlessContentKeyRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    key: schema.enum.optional(Object.values(SbmHeadlessContentKeyEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'key.enum': 'Please provide a valid content key',
  };
}
