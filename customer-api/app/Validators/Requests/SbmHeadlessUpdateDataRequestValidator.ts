import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SbmHeadlessScreenEnum } from 'Contracts/enums/SbmHeadless';

export default class SbmHeadlessUpdateDataRequestValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    screenName: schema.enum(Object.values(SbmHeadlessScreenEnum)),
    email: schema.string.optional({ trim: true }, [
      rules.email(),
      rules.requiredWhen('screenName', '=', SbmHeadlessScreenEnum.PERSONAL_INFO_SCREEN),
    ]),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'screenName.required': 'Screen name is required',
    'screenName.enum': 'Please provide a valid screen name',
    'email.email': 'Enter a valid email',
    'email.requiredWhen': 'Email is required',
  };
}
