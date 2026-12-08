import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';

type SbmVersionContextType = {
  sbmVersion?: SbmVersionEnum | null;
  customerSbmLeadDetails?: {
    sbmVersion?: SbmVersionEnum | null;
  } | null;
} | null;

class SbmScreenResolver {
  public getSbmVersion(context?: SbmVersionContextType): SbmVersionEnum | null {
    return context?.customerSbmLeadDetails?.sbmVersion ?? context?.sbmVersion ?? null;
  }

  public isHeadlessVersion(context?: SbmVersionContextType): boolean {
    return this.getSbmVersion(context) === SbmVersionEnum.HEADLESS;
  }

  public getApplyScreen(context?: SbmVersionContextType): CustomerScreenEnum {
    if (this.isHeadlessVersion(context)) {
      return CustomerScreenEnum.SBM_HEADLESS_GET_STARTED;
    }

    return CustomerScreenEnum.SBM_LOGIN_BOTTOM_SHEET;
  }

  public getLandingScreen(context?: SbmVersionContextType): CustomerScreenEnum {
    if (this.isHeadlessVersion(context)) {
      return CustomerScreenEnum.SBM_HEADLESS_LANDING_MODULE;
    }

    return CustomerScreenEnum.SBM_SDK_LANDING_MODULE;
  }

  public resolveScreen(screen: CustomerScreenEnum, context?: SbmVersionContextType): CustomerScreenEnum {
    if ([CustomerScreenEnum.SBM_LOGIN_BOTTOM_SHEET, CustomerScreenEnum.SBM_HEADLESS_GET_STARTED].includes(screen)) {
      return this.getApplyScreen(context);
    }

    if ([CustomerScreenEnum.SBM_SDK_LANDING_MODULE, CustomerScreenEnum.SBM_HEADLESS_LANDING_MODULE].includes(screen)) {
      return this.getLandingScreen(context);
    }

    return screen;
  }
}

export default new SbmScreenResolver();
