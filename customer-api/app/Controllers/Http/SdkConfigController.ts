import SdkConfigService from 'App/Services/SdkConfigService';
import { AppCredentialsType } from 'Contracts/types/SdkConfig';

export default class SdkConfigController {
  public getAppCredentials(): AppCredentialsType {
    return SdkConfigService.getAppCredentials();
  }
}
