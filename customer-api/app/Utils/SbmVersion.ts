import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

export default class SbmVersion {
  public static getSbmVersionRatio(appVersion?: string): SbmVersionEnum {
    if (
      appVersion &&
      !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.SBM_HEADLESS_ROLLOUT_APP_VERSION)
    ) {
      return SbmVersionEnum.SMT;
    }

    const sbmHeadlessRedirectionPercent = Number(Env.get('SBM_HEADLESS_REDIRECTION_PERCENT'));

    const randomValue = Math.floor(Math.random() * 100);
    const position = randomValue % 100;

    if (position < sbmHeadlessRedirectionPercent) {
      return SbmVersionEnum.HEADLESS;
    }
    return SbmVersionEnum.SMT;
  }
}
