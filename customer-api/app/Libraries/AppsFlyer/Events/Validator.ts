import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AppsFlyerAppPlatformEnum } from '../contract/enums';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    eventName: schema.string(),
    platform: schema.string(),
    iosVendorId: schema.string.optional({ trim: true }, [
      rules.requiredWhen('platform', '=', AppsFlyerAppPlatformEnum.IOS),
    ]),
    androidAdvId: schema.string.optional({ trim: true }, [
      rules.requiredWhen('platform', '=', AppsFlyerAppPlatformEnum.ANDROID),
    ]),
    eventValue: schema.object.optional().anyMembers(),
    customerUserId: schema.string.optional({ trim: true }),
    appsFlyerId: schema.string.optional({ trim: true }),
    eventCurrency: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'eventName.required': 'Event name is required',
    'iosVendorId.requiredWhen': 'iOS Vendor ID is required when platform is iOS',
    'androidAdvId.requiredWhen': 'Android Advertising ID is required when platform is Android',
    'androidId.requiredWhen': 'Android ID is required when platform is Android and Android Set ID is not provided',
  };
}
