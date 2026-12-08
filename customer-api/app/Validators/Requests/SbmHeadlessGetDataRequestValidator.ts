import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SbmHeadlessScreenEnum } from 'Contracts/enums/SbmHeadless';

export default class SbmHeadlessGetDataRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    screenName: schema.enum(Object.values(SbmHeadlessScreenEnum)),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screenName.required': 'Screen name is required',
    'screenName.enum': 'Please provide a valid screen name',
  };
}
