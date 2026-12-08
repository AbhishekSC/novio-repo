import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { SingularAppPlatformEnum } from '..';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public refs = schema.refs({
    isAndroidSetIdRequired: this.data?.platform === SingularAppPlatformEnum.ANDROID && this.data?.androidSetId,
    isAndroidIdRequired: this.data?.platform === SingularAppPlatformEnum.ANDROID && !this.data?.androidSetId,
    isWebDeviceIdRequired: this.data?.platform === SingularAppPlatformEnum.WEB,
  });

  public schema = schema.create({
    eventName: schema.string(),
    platform: schema.string(),
    bundleId: schema.string(),
    iosVendorId: schema.string.optional([rules.requiredWhen('platform', '=', SingularAppPlatformEnum.IOS)]),
    androidAdvId: schema.string.optional([rules.requiredWhen('platform', '=', SingularAppPlatformEnum.ANDROID)]),
    androidSetId: schema.string.optional([rules.requiredWhen('isAndroidSetIdRequired', '=', true)]),
    androidId: schema.string.optional([rules.requiredWhen('isAndroidIdRequired', '=', true)]),
    webDeviceId: schema.string.optional([rules.requiredWhen('isWebDeviceIdRequired', '=', true)]),
    version: schema.string.optional([rules.requiredWhen('isWebDeviceIdRequired', '=', false)]),
    eventData: schema.object.optional().anyMembers(),
    globalProperties: schema.object.optional().anyMembers(),
    customUserId: schema.string.optional(),
    customerType: schema.string.optional({ trim: true }),
    deeplinkType: schema.string.optional(),
    yesEligible: schema.boolean.optional(),
    sbmEligible: schema.boolean.optional(),
    appliedForYesBank: schema.boolean.optional(),
    status: schema.boolean.optional(),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {};
}
