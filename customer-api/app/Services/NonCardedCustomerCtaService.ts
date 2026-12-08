import Customer from 'App/Models/Customer';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum, SecuredCardVariationEnum } from 'Contracts/enums/Customer';
import { LenderEnum } from 'Contracts/enums/Lender';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';
import YesBankCustomerService from './YesBankCustomerService';
import CustomerScreenViewService from './CustomerScreenViewService';
import NovioCardsService from 'App/Services/NovioCardsService';
import IobCustomerService from 'App/Services/IobCustomerService';
import Utils from 'App/Utils/Utils';
import SbmScreenResolver from 'App/Utils/SbmScreenResolver';

export type NonCardedCustomerCtaActionType = {
  screen: CustomerScreenEnum | null;
  target: OfferBannerTargetEnum;
  targetUrl: string;
  event: {
    eventName: 'button_clicked' | 'banner_clicked';
    analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'];
    eventProperties: {
      buttonName: string;
    } & Record<string, unknown>;
  };
};

type NonCardedCtaSourceType = 'DEFAULT' | 'NOVIO_SCORE';

class NonCardedCustomerCtaService {
  public async getApplyNowCtaAction(
    customer: Customer,
    source: NonCardedCtaSourceType = 'DEFAULT',
    appVersion?: string,
  ): Promise<NonCardedCustomerCtaActionType | null> {
    const loadPromises: Promise<void>[] = [];
    if (!customer.customerSbmLeadDetails) {
      loadPromises.push(customer.load('customerSbmLeadDetails'));
    }
    if (!customer.customerDcbLeadDetails) {
      loadPromises.push(customer.load('customerDcbLeadDetails'));
    }
    if (!customer.customerYesBankLeadDetails) {
      loadPromises.push(customer.load('customerYesBankLeadDetails'));
    }
    await Promise.all(loadPromises);

    const { homeExperience, eligibleForUpgrade } = await this.resolveHomeExperience(customer, appVersion);
    const isYesCoBrandCardRollout = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.YES_CO_BRAND_CARD_ROLLOUT_APP_VERSION,
    );

    let screen: CustomerScreenEnum | null = SbmScreenResolver.getApplyScreen(customer);
    let target = OfferBannerTargetEnum.INAPP;
    let targetUrl = '';

    if (
      [
        UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,
        UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER,
        UserCategoryEnum.IOB_CARD_ISSUED_USER,
      ].includes(homeExperience) ||
      !eligibleForUpgrade
    ) {
      return null;
    }

    switch (homeExperience) {
      case UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER:
      case UserCategoryEnum.SBM_REJECTED_AND_DCB_NEW_USER:
        screen = CustomerScreenEnum.DCB_GET_STARTED_SCREEN;
        break;

      case UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER:
      case UserCategoryEnum.DCB_REJECTED_AND_SBM_NEW_USER:
        screen = SbmScreenResolver.getApplyScreen(customer);
        break;

      case UserCategoryEnum.IOB_CARD_CLOSED_AND_SBM_NEW_USER:
      case UserCategoryEnum.IOB_REJECTED_AND_SBM_NEW_USER:
        screen = SbmScreenResolver.getApplyScreen(customer);
        break;

      case UserCategoryEnum.INTERMEDIATE_USER:
      case UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER:
        if (!customer.customerSbmLeadDetails) {
          screen = CustomerScreenEnum.DCB_SDK_LANDING_MODULE;
          break;
        }
        screen = SbmScreenResolver.getLandingScreen(customer);
        break;

      case UserCategoryEnum.DCB_NEW_USER:
        screen = CustomerScreenEnum.DCB_GET_STARTED_SCREEN;
        break;

      case UserCategoryEnum.DCB_INTERMEDIATE_USER:
        screen = CustomerScreenEnum.DCB_SDK_LANDING_MODULE;
        break;

      case UserCategoryEnum.IOB_NEW_USER:
        screen = CustomerScreenEnum.IOB_GET_STARTED_SCREEN;
        break;

      case UserCategoryEnum.IOB_INTERMEDIATE_USER: {
        const { screen: iobContinueScreen } = await IobCustomerService.checkScreen(customer);
        screen = iobContinueScreen;
        break;
      }

      case UserCategoryEnum.YES_BANK_NEW_USER:
      case UserCategoryEnum.YES_BANK_INTERMEDIATE_USER:
        if (
          customer.customerYesBankLeadDetails &&
          customer.customerYesBankLeadDetails.status !== YesCustomerStatusEnum.REJECTED
        ) {
          screen = null;
          targetUrl = YesBankCustomerService.getResumeLinkByLeadId(customer.customerYesBankLeadDetails.credilioLeadId);
          target = OfferBannerTargetEnum.WEBVIEW;
        } else {
          screen = isYesCoBrandCardRollout
            ? CustomerScreenEnum.YES_BANK_GET_STARTED_SCREEN
            : CustomerScreenEnum.YES_BANK_PROFILE_BOTTOM_SHEET;
        }
        break;

      case UserCategoryEnum.NEW_USER:
      case UserCategoryEnum.SECURED_CARD_NEW_USER:
      default:
        if (customer.securedCardVariation === SecuredCardVariationEnum.BENEFIT_VARIATION_A) {
          screen = CustomerScreenEnum.SECURED_CARDS_BUILD_YOUR_FD_SCREEN;
        } else if (customer.securedCardVariation === SecuredCardVariationEnum.LISTING_VARIATION_B) {
          screen = CustomerScreenEnum.SECURED_CARDS_CHOOSE_YOUR_CARD_SCREEN;
        } else if (customer.showDcb) {
          screen = CustomerScreenEnum.DCB_GET_STARTED_SCREEN;
        } else if (customer.showIob) {
          screen = CustomerScreenEnum.IOB_GET_STARTED_SCREEN;
        } else if (customer.meta?.isEligibleForYesNovio) {
          screen = isYesCoBrandCardRollout
            ? CustomerScreenEnum.YES_BANK_GET_STARTED_SCREEN
            : CustomerScreenEnum.YES_BANK_PROFILE_BOTTOM_SHEET;
        }
        break;
    }

    const postFdLenderScreen = await NovioCardsService.getPostFdLenderScreen(customer, appVersion);

    if (postFdLenderScreen?.screen) {
      screen = postFdLenderScreen.screen;
      target = OfferBannerTargetEnum.INAPP;
      targetUrl = '';
    }

    return {
      screen,
      target,
      targetUrl,
      event: {
        eventName: source === 'NOVIO_SCORE' ? 'banner_clicked' : 'button_clicked',
        analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
        eventProperties: { buttonName: source === 'NOVIO_SCORE' ? 'Apply Now' : 'Get novio Card now' },
      },
    };
  }

  public async resolveHomeExperience(
    customer: Customer,
    appVersion?: string,
  ): Promise<{ homeExperience: UserCategoryEnum; eligibleForUpgrade: boolean }> {
    const { homeExperience, eligibleForUpgrade } = await CustomerScreenViewService.getAndUpdateUserType(
      customer,
      appVersion,
    );
    return { homeExperience, eligibleForUpgrade };
  }

  public getLenderApplyScreen(lenderId: LenderEnum, sbmVersion?: SbmVersionEnum | null): CustomerScreenEnum {
    const sbmVersionContext = { sbmVersion };

    switch (lenderId) {
      case LenderEnum.DCB_NOVIO:
        return CustomerScreenEnum.DCB_GET_STARTED_SCREEN;
      case LenderEnum.CREDILIO_GILD:
      case LenderEnum.SBM:
        return SbmScreenResolver.getApplyScreen(sbmVersionContext);
      case LenderEnum.YES_NOVIO:
      case LenderEnum.YES:
        return CustomerScreenEnum.YES_BANK_GET_STARTED_SCREEN;
      case LenderEnum.IOB_NOVIO:
        return CustomerScreenEnum.IOB_GET_STARTED_SCREEN;
      default:
        return SbmScreenResolver.getApplyScreen(sbmVersionContext);
    }
  }
}

export default new NonCardedCustomerCtaService();
