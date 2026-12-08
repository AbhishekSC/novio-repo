import Utils from 'App/Utils/Utils';
import { SdkEnum } from 'Contracts/enums/SdkConfig';
import { AppCredentialsType } from 'Contracts/types/SdkConfig';

class SdkConfigService {
  private readonly sdkConfig: AppCredentialsType = {
    [SdkEnum.SBM]: {
      redirectUrl: this.sbmRedirectUrl,
      whitelistedDomains: this.sbmWhitelistedDomains,
    },
    [SdkEnum.DCB]: {
      redirectUrl: this.dcbRedirectUrl,
      whitelistedDomains: this.dcbWhitelistedDomains,
    },
    [SdkEnum.IOB]: {
      redirectUrl: this.iobRedirectUrl,
      whitelistedDomains: this.iobWhitelistedDomains,
    },
  };

  public getAppCredentials(): AppCredentialsType {
    return this.sdkConfig;
  }

  public get dcbRedirectUrl(): string {
    return Utils.isProduction() ? 'https://cbp-api.dcb.bank.in' : 'https://uat2cbp.dcbbank.com';
  }

  public get sbmRedirectUrl(): string {
    return Utils.isProduction() ? 'https://smtplatform.sbm.bank.in' : 'https://sbmsmartbankinguat.sbm.bank.in';
  }

  public get iobRedirectUrl(): string {
    return Utils.isProduction()
      ? 'https://creditcard.iob.bank.in/GeniusMobileCCService_IOB_V0.0.3/Genius'
      : 'https://isgmv.co.in:9443/GeniusMobileCCService_IOB/Genius';
  }

  public get sbmWhitelistedDomains(): string[] {
    return [
      'm2pfintech.com',
      'smtplatform.sbmbank.co.in',
      'sbmwallet.m2pfintech.com',
      'api.razorpay.com',
      'checkout.razorpay.com',
      'razorpay.com',
      'auth-sit.yappay.in',
    ];
  }

  public get dcbWhitelistedDomains(): string[] {
    return [
      'capture.kyc.idfy.com',
      'm2pfintech.com',
      'smtplatform.dcbbank.co.in',
      'dcbwallet.m2pfintech.com',
      'api.razorpay.com',
      'checkout.razorpay.com',
      'razorpay.com',
      'auth-sit.yappay.in',
      'swallet.yappay.in',
      'credit-swallet.m2pfintech.com',
    ];
  }

  public get iobWhitelistedDomains(): string[] {
    return [
      'm2pfintech.com',
      'creditcard.iob.bank.in',
      'isgmv.co.in',
      'api.razorpay.com',
      'checkout.razorpay.com',
      'razorpay.com',
      'auth-sit.yappay.in',
    ];
  }
}

export default new SdkConfigService();
