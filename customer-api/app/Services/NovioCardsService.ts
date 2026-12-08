import Env from '@ioc:Adonis/Core/Env';
import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import NovioCardMaster from 'App/Models/NovioCardMaster';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import { SecuredCreditCardVariantEnum } from 'Contracts/enums/CustomerCreditCard';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { DcbCustomerStatusEnum, DcbCustomerSubStatusEnum, DcbPostFdStatuses } from 'Contracts/enums/DcbSpense';
import { IobPostFdStatuses, IobStatusEnum } from 'Contracts/enums/Iob';
import { LenderEnum } from 'Contracts/enums/Lender';
import { NovioCardCtaLabelEnum, NovioCardEventEnum, HomePageApplicationTypeEnum } from 'Contracts/enums/NovioCards';
import { HomePageNovioApplicationType } from 'Contracts/types/NovioCards';
import { AnalyticsToolsEnum, ComponentActionType, ComponentTypeEnum } from 'Contracts/enums/ScreenView';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum, SbmPostFdStatuses } from 'Contracts/enums/SbmSpense';
import { YesBankPostApprovedSubStatuses, YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import {
  NovioCardCarouselItemType,
  NovioCardCatalogCtaType,
  LenderApplication,
  UserApplication,
} from 'Contracts/types/NovioCards';
import { DateTime } from 'luxon';
import type { ScreenViewResponseType } from 'App/Services/CustomerScreenViewService';
import CustomerScreenViewService from 'App/Services/CustomerScreenViewService';
import CustomerService from './CustomerService';
import IobCustomerService from './IobCustomerService';
import NonCardedCustomerCtaService, { NonCardedCustomerCtaActionType } from 'App/Services/NonCardedCustomerCtaService';
import NovioCardMasterService from 'App/Services/NovioCardMasterService';
import YesBankCustomerService from 'App/Services/YesBankCustomerService';
import Utils from '../Utils/Utils';
import SbmScreenResolver from 'App/Utils/SbmScreenResolver';

const novioLenderGroup = [LenderEnum.SBM, LenderEnum.DCB_NOVIO, LenderEnum.YES_NOVIO, LenderEnum.IOB_NOVIO] as const;

const HOME_PAGE_TERMINAL_STATUS_VISIBILITY_DAYS = 30;

const CARD_APPLICATION_SORT_ORDER = {
  POST_FD: 1,
  WIP: 2,
  NOT_APPLIED: 3,
  NOT_ELIGIBLE: 4,
  REJECTED: 5,
  CLOSED: 6,
} as const;

const SHARED_CARD_PICKER_SCREENS = new Set<CustomerScreenEnum>([
  CustomerScreenEnum.SECURED_CARDS_CHOOSE_YOUR_CARD_SCREEN,
  CustomerScreenEnum.SECURED_CARDS_BUILD_YOUR_FD_SCREEN,
]);

const LENDER_APPLY_SCREENS: Partial<Record<CustomerScreenEnum, LenderEnum>> = {
  [CustomerScreenEnum.DCB_GET_STARTED_SCREEN]: LenderEnum.DCB_NOVIO,
  [CustomerScreenEnum.DCB_SDK_LANDING_MODULE]: LenderEnum.DCB_NOVIO,
  [CustomerScreenEnum.SBM_LOGIN_BOTTOM_SHEET]: LenderEnum.SBM,
  [CustomerScreenEnum.SBM_HEADLESS_GET_STARTED]: LenderEnum.SBM,
  [CustomerScreenEnum.SBM_SDK_LANDING_MODULE]: LenderEnum.SBM,
  [CustomerScreenEnum.SBM_HEADLESS_LANDING_MODULE]: LenderEnum.SBM,
  [CustomerScreenEnum.YES_BANK_PROFILE_BOTTOM_SHEET]: LenderEnum.YES_NOVIO,
  [CustomerScreenEnum.IOB_GET_STARTED_SCREEN]: LenderEnum.IOB_NOVIO,
};

const YES_NOVIO_LENDER_IDS = new Set<LenderEnum>([LenderEnum.YES_NOVIO]);

const MULTI_VARIANT_LENDER_GROUPS = new Set<LenderEnum>([LenderEnum.DCB_NOVIO, LenderEnum.IOB_NOVIO]);

type LenderConfig = {
  name: string;
  url?: string;
};

export type OtherAppliedLenderActionType = {
  title: string;
  subTitle: string;
  cta: {
    name: string;
    url?: string;
  };
};

export type CheckHasCardIssuedOrPostFdLenderResponseType = {
  success: boolean;
  customerCode?: string;
  hasCardIssuedOrPostFdLender: boolean;
  action?: OtherAppliedLenderActionType;
};

const WIP_STATUSES = new Set<CustomerNovioCardStatus>([
  CustomerNovioCardStatus.INITIATED,
  CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS,
]);

export const SBM_FD_REFUNDED_SUB_STATUSES = new Set<CredilioGildSubStatusEnum>([
  CredilioGildSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_SUCCESSFUL_CUSTOMER_TO_RETRY_PAYMENT,
  CredilioGildSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_INITIATED_CUSTOMER_TO_RETRY_PAYMENT,
  CredilioGildSubStatusEnum.VKYC_TAT_CROSSED_FD_AMOUNT_REFUNDED,
  CredilioGildSubStatusEnum.VKYC_TAT_CROSSED_FD_REFUND_INITIATED,
  CredilioGildSubStatusEnum.BANK_POLICY_DECLINE_FD_AMOUNT_REFUNDED,
  CredilioGildSubStatusEnum.VKYC_REJECTED_FD_AMOUNT_REFUNDED,
  CredilioGildSubStatusEnum.VKYC_REJECTED_FD_REFUND_INITIATED,
]);

export const DCB_FD_REFUNDED_SUB_STATUSES = new Set<DcbCustomerSubStatusEnum>([
  DcbCustomerSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_SUCCESSFUL_CUSTOMER_TO_RETRY_PAYMENT,
  DcbCustomerSubStatusEnum.VKYC_INCOMPLETE_FAILED_REFUND_INITIATED_CUSTOMER_TO_RETRY_PAYMENT,
  DcbCustomerSubStatusEnum.VKYC_TAT_CROSSED_FD_AMOUNT_REFUNDED,
  DcbCustomerSubStatusEnum.VKYC_TAT_CROSSED_FD_REFUND_INITIATED,
  DcbCustomerSubStatusEnum.BANK_POLICY_DECLINE_FD_AMOUNT_REFUNDED,
  DcbCustomerSubStatusEnum.VKYC_REJECTED_FD_AMOUNT_REFUNDED,
  DcbCustomerSubStatusEnum.VKYC_REJECTED_FD_REFUND_INITIATED,
]);

class NovioCardsService {
  public async checkHasCardIssuedOrPostFdLender(mobile: number): Promise<CheckHasCardIssuedOrPostFdLenderResponseType> {
    const customer = await CustomerService.getCustomerByMobile(mobile);
    if (!customer) {
      return {
        success: false,
        hasCardIssuedOrPostFdLender: false,
      };
    }

    const action = await this.getOtherAppliedLenderDetails(customer, true);
    if (!action) {
      return {
        success: true,
        hasCardIssuedOrPostFdLender: false,
      };
    }

    return {
      success: true,
      customerCode: customer.code,
      hasCardIssuedOrPostFdLender: true,
      action,
    };
  }

  public async getOtherAppliedLenderDetails(
    customer: Customer,
    ignoreYesPostFd = false,
  ): Promise<OtherAppliedLenderActionType | null> {
    await CustomerService.loadCustomerDetails(customer);
    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    const playStoreLink =
      'https://novio.onelink.me/j84P?af_js_web=true&af_ss_ver=2_10_0&pid=website&c=download_novio&af_sub1=download_button_navbar_index&af_ss_ui=true';
    const hasIssuedCard = await this.hasAnyNovioCardIssued(customer, iobCustomerDetail);
    if (hasIssuedCard) {
      return {
        title: 'Card already issued',
        subTitle: 'You are holding an existing novio card. Please download novio app to manage your card.',
        cta: {
          name: 'Download novio',
          url: playStoreLink,
        },
      };
    }

    const postFdLender = [...novioLenderGroup].find(
      (lender) =>
        this.isPostFixedDeposit(lender, customer, iobCustomerDetail, ignoreYesPostFd) &&
        !this.isFixedDepositRefunded(lender, customer, iobCustomerDetail),
    );

    if (postFdLender) {
      const lenderConfig: Record<(typeof novioLenderGroup)[number], LenderConfig> = {
        [LenderEnum.SBM]: {
          name: 'SBM',
          url: this.getResumeLink(customer.customerSbmLeadDetails?.credilioLeadId),
        },
        [LenderEnum.DCB_NOVIO]: {
          name: 'DCB',
          url: this.getResumeLink(customer.customerDcbLeadDetails?.credilioLeadId),
        },
        [LenderEnum.IOB_NOVIO]: {
          name: 'IOB',
          url: playStoreLink,
        },
        [LenderEnum.YES_NOVIO]: {
          name: 'YES',
          url: YesBankCustomerService.getResumeLinkByLeadId(customer.customerYesBankLeadDetails?.credilioLeadId),
        },
      };

      const { name: lenderName, url } = lenderConfig[postFdLender as (typeof novioLenderGroup)[number]];
      const hasIobLender = lenderName === 'IOB';

      return {
        title: 'Application in progress',
        subTitle: hasIobLender
          ? `You have an existing ${lenderName} card application. Continue your application on novio app.`
          : `You have an existing ${lenderName} card application. To continue, please click below.`,
        cta: {
          name: hasIobLender ? 'Continue on novio' : 'Continue',
          ...(url ? { url } : {}),
        },
      };
    }

    return null;
  }

  private getResumeLink(credilioLeadId?: number): string | undefined {
    if (!credilioLeadId) {
      return '';
    }

    const baseUrl = Env.get('NOVIO_IN_BASE_URL');
    return `${baseUrl}/credit-card/resume-journey/?lid=${credilioLeadId}`;
  }

  public async getHomePageNovioApplications(
    customer: Customer,
    appVersion?: string,
  ): Promise<HomePageNovioApplicationType[]> {
    const { applications } = await this.getHomePageNovioApplicationsWithMeta(customer, appVersion);
    return applications;
  }

  public async getHomePageNovioApplicationsWithMeta(
    customer: Customer,
    appVersion?: string,
  ): Promise<{
    applications: HomePageNovioApplicationType[];
    hasPostFdApplication: boolean;
    hasIssuedCard: boolean;
  }> {
    const lenderApplications = await this.getLenderApplications(customer, appVersion);
    const applications = this.buildHomePageNovioApplications(lenderApplications);

    const wipApplications = applications.filter(
      (application) => application.applicationType === HomePageApplicationTypeEnum.WIP,
    );
    const hasPostFdApplication = wipApplications.some(
      (application) => application.isPostFixedDeposit && !application.isFixedDepositRefunded,
    );

    const hasIssuedCard = [...lenderApplications.values()].some(
      (lenderApplication) => lenderApplication.status === CustomerNovioCardStatus.ISSUED,
    );

    return {
      applications: this.sortLenderBasedOnApplicationStatus(applications),
      hasPostFdApplication,
      hasIssuedCard,
    };
  }

  public async getPostFdLenderScreen(
    customer: Customer,
    appVersion?: string,
  ): Promise<{ screen: CustomerScreenEnum | null } | null> {
    const { applications, hasPostFdApplication } = await this.getHomePageNovioApplicationsWithMeta(
      customer,
      appVersion,
    );

    if (!hasPostFdApplication) {
      return null;
    }

    const postFdApplication = applications.find(
      (application) =>
        application.applicationType === HomePageApplicationTypeEnum.WIP &&
        application.isPostFixedDeposit &&
        !application.isFixedDepositRefunded,
    );

    if (!postFdApplication) {
      return null;
    }

    const continueAction = await this.getContinueActionForLender(postFdApplication.lender, customer);
    return { screen: continueAction.screen };
  }

  private sortLenderBasedOnApplicationStatus(
    homePageNovioApplications: HomePageNovioApplicationType[],
  ): HomePageNovioApplicationType[] {
    const homePageApplicationTypeOrder: Record<HomePageApplicationTypeEnum, number> = {
      [HomePageApplicationTypeEnum.WIP]: 1,
      [HomePageApplicationTypeEnum.CARD_CLOSED]: 2,
      [HomePageApplicationTypeEnum.REJECTED]: 3,
    };
    const postFdWip = homePageNovioApplications.find(
      (application) => application.isPostFixedDeposit && !application.isFixedDepositRefunded,
    );

    if (postFdWip) {
      return homePageNovioApplications.filter(
        (application) => application.isPostFixedDeposit && !application.isFixedDepositRefunded,
      );
    }

    return homePageNovioApplications.sort(
      (left, right) =>
        homePageApplicationTypeOrder[left.applicationType] - homePageApplicationTypeOrder[right.applicationType],
    );
  }

  private buildHomePageNovioApplications(
    lenderApplications: ReadonlyMap<LenderEnum, LenderApplication>,
  ): HomePageNovioApplicationType[] {
    const activeLenderApplications = [...lenderApplications.values()].filter(
      (lenderApplication) => !lenderApplication.isLeadExpired,
    );

    const applications: HomePageNovioApplicationType[] = [];

    for (const lenderApplication of activeLenderApplications) {
      let applicationType: HomePageApplicationTypeEnum | null = null;

      if (lenderApplication.isWorkInProgress) {
        applicationType = HomePageApplicationTypeEnum.WIP;
      } else {
        const { status, terminalStatusDate } = lenderApplication;

        const isCardClosed = lenderApplication.isCardClosed;
        const isRejected = status === CustomerNovioCardStatus.REJECTED;
        if (isCardClosed || isRejected) {
          const isWithinVisibilityWindow =
            !terminalStatusDate ||
            DateTime.now().diff(terminalStatusDate, 'days').days <= HOME_PAGE_TERMINAL_STATUS_VISIBILITY_DAYS;

          if (isWithinVisibilityWindow) {
            applicationType = isCardClosed
              ? HomePageApplicationTypeEnum.CARD_CLOSED
              : HomePageApplicationTypeEnum.REJECTED;
          }
        }
      }

      if (!applicationType) {
        continue;
      }

      applications.push({
        lender: lenderApplication.lenderGroup,
        applicationType,
        isPostFixedDeposit: lenderApplication.isPostFixedDeposit,
        isFixedDepositRefunded: lenderApplication.isFixedDepositRefunded,
      });
    }

    return applications;
  }

  public async hydrateScreenViewResponse({
    screenView,
    customer,
    appVersion,
  }: {
    screenView: ScreenViewResponseType[];
    customer: Customer;
    appVersion?: string;
  }): Promise<ScreenViewResponseType[]> {
    const novioCards = await NovioCardMasterService.getActiveNovioCards();
    const carouselItems = await this.getNovioCardDetails({
      novioCards,
      customer,
      appVersion,
    });

    return screenView.map((component) => {
      if (component.type !== ComponentTypeEnum.NOVIO_CARD_CAROUSEL) {
        return component;
      }

      return {
        ...component,
        data: {
          ...component.data,
          items: carouselItems,
        },
      };
    });
  }

  // We have hide the multi-card tab for Discovery users. Once we enable it, we will uncomment this code.

  // public async getDiscoveryNovioCardDetails(): Promise<NovioCardCarouselItemType[]> {
  //   const novioCards = await NovioCardMasterService.getActiveNovioCards(true);
  //   return novioCards.map((card, index) => ({
  //     cardVariant: card.id,
  //     lender: card.lenderId,
  //     title: card.title,
  //     subTitle: card.subTitle,
  //     cardImage: card.cardImage,
  //     bankLogo: card.lenderProduct?.logo ?? card.lenderProduct?.lender?.logo ?? '',
  //     fdAmount: card.fdAmount,
  //     isSecured: card.isSecured,
  //     benefits: card.benefits,
  //     order: index + 1,
  //     cta: this.getDiscoveryCardCta(card.title),
  //   }));
  // }

  // private getDiscoveryCardCta(cardName: string): NovioCardCatalogCtaType {
  //   return {
  //     label: NovioCardCtaLabelEnum.APPLY_NOW,
  //     visible: true,
  //     enabled: true,
  //     action: {
  //       target: OfferBannerTargetEnum.INAPP,
  //       screen: RegistrationScreenEnum.ONBOARDING_MOBILE_SCREEN,
  //       event: {
  //         eventName: NovioCardEventEnum.APPLY_NOW_NOVIO_CARDS,
  //         analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
  //         eventProperties: { cardName },
  //       },
  //     },
  //   };
  // }

  private async getNovioCardDetails({
    novioCards,
    customer,
    appVersion,
  }: {
    novioCards: NovioCardMaster[];
    customer: Customer;
    appVersion?: string;
  }): Promise<NovioCardCarouselItemType[]> {
    const userApplication = await this.getUserApplication(customer, appVersion);
    const sortedNovioCards = this.sortNovioCardsBasedOnStatus(novioCards, userApplication, appVersion, customer);

    return sortedNovioCards.map((card, index) => {
      const cta = this.getCardCta({
        lender: card.lenderId,
        cardName: card.title,
        customer,
        userApplication,
      });

      return {
        cardVariant: card.id,
        lender: card.lenderId,
        title: card.title,
        subTitle: card.subTitle,
        cardImage: card.cardImage,
        bankLogo: card.lenderProduct?.logo ?? card.lenderProduct?.lender?.logo ?? '',
        fdAmount: card.fdAmount,
        isSecured: card.isSecured,
        benefits: card.benefits,
        order: index + 1,
        cta,
      };
    });
  }

  private sortNovioCardsBasedOnStatus(
    novioCards: NovioCardMaster[],
    userApplication: UserApplication,
    appVersion?: string,
    customer?: Customer,
  ): NovioCardMaster[] {
    const visibleNovioCards = novioCards.filter((card) => {
      const isYesCoBrandCardRollout = Utils.isAppVersionGreaterOrEqualToBaseVersion(
        appVersion,
        Utils.YES_CO_BRAND_CARD_ROLLOUT_APP_VERSION,
      );

      if (card.lenderId !== LenderEnum.YES_NOVIO) {
        return true;
      }

      const isDeeplinkCustomer = customer?.meta?.lenderDeeplink?.isReAssignedFromDeepLink;

      if (!isYesCoBrandCardRollout && isDeeplinkCustomer) {
        return false;
      }

      const shouldHideYesCard =
        (isYesCoBrandCardRollout && card.id === 'YES_BASIC') ||
        (!isYesCoBrandCardRollout && card.id === 'YES_MASTERCARD');

      if (shouldHideYesCard) {
        return false;
      }

      const yesApplication = userApplication.lenderApplications.get(LenderEnum.YES_NOVIO);
      if (
        yesApplication &&
        isYesCoBrandCardRollout &&
        [CustomerNovioCardStatus.REJECTED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(yesApplication.status)
      ) {
        return true;
      }

      return userApplication.isEligibleForYesNovio;
    });

    const hasWorkInProgressApplication = [...userApplication.lenderApplications.values()].some(
      (application) => application.isWorkInProgress,
    );

    if (!hasWorkInProgressApplication) {
      return [...visibleNovioCards].sort((left, right) => {
        const leftRank = this.getTerminalDemotionRank(left, userApplication);
        const rightRank = this.getTerminalDemotionRank(right, userApplication);
        return leftRank - rightRank;
      });
    }

    return [...visibleNovioCards].sort((left, right) => {
      const leftRank = this.getCardApplicationSortOrder(left, userApplication);
      const rightRank = this.getCardApplicationSortOrder(right, userApplication);

      if (leftRank !== rightRank) {
        return leftRank - rightRank;
      }

      const leftLenderOrder = left.lenderProduct?.order ?? Number.MAX_SAFE_INTEGER;
      const rightLenderOrder = right.lenderProduct?.order ?? Number.MAX_SAFE_INTEGER;
      if (leftLenderOrder !== rightLenderOrder) {
        return leftLenderOrder - rightLenderOrder;
      }

      return left.order - right.order;
    });
  }

  private getCardApplicationSortOrder(card: NovioCardMaster, userApplication: UserApplication): number {
    const lenderApplication = userApplication.lenderApplications.get(card.lenderId);
    if (!lenderApplication) {
      return CARD_APPLICATION_SORT_ORDER.NOT_APPLIED;
    }

    if (lenderApplication.status === CustomerNovioCardStatus.CARD_CLOSED) {
      return CARD_APPLICATION_SORT_ORDER.CLOSED;
    }

    if (lenderApplication.status === CustomerNovioCardStatus.REJECTED) {
      return CARD_APPLICATION_SORT_ORDER.REJECTED;
    }

    if (
      userApplication.postFdLender === card.lenderId &&
      lenderApplication.isPostFixedDeposit &&
      !lenderApplication.isFixedDepositRefunded
    ) {
      return CARD_APPLICATION_SORT_ORDER.POST_FD;
    }

    if (lenderApplication.isWorkInProgress) {
      return CARD_APPLICATION_SORT_ORDER.WIP;
    }

    return CARD_APPLICATION_SORT_ORDER.NOT_APPLIED;
  }

  private getTerminalDemotionRank(card: NovioCardMaster, userApplication: UserApplication): number {
    const rank = this.getCardApplicationSortOrder(card, userApplication);
    return rank >= CARD_APPLICATION_SORT_ORDER.REJECTED ? rank : 0;
  }

  private async getLenderApplications(
    customer: Customer,
    appVersion?: string,
  ): Promise<Map<LenderEnum, LenderApplication>> {
    await CustomerService.loadCustomerDetails(customer);

    const [sbmStatus, yesStatus, dcbStatus, iobStatus, iobCustomerDetail] = await Promise.all([
      CustomerScreenViewService.getSbmNovioStatus(customer, appVersion),
      CustomerScreenViewService.getYesNovioStatus(customer),
      CustomerScreenViewService.getDcbNovioStatus(customer, appVersion),
      CustomerScreenViewService.getIobNovioStatus(customer),
      IobCustomerDetail.findOneBy({ customerId: customer.id }),
    ]);

    return new Map<LenderEnum, LenderApplication>([
      [LenderEnum.YES_NOVIO, this.getLenderApplication(LenderEnum.YES_NOVIO, yesStatus, customer, iobCustomerDetail)],
      [LenderEnum.SBM, this.getLenderApplication(LenderEnum.SBM, sbmStatus, customer, iobCustomerDetail)],
      [LenderEnum.DCB_NOVIO, this.getLenderApplication(LenderEnum.DCB_NOVIO, dcbStatus, customer, iobCustomerDetail)],
      [LenderEnum.IOB_NOVIO, this.getLenderApplication(LenderEnum.IOB_NOVIO, iobStatus, customer, iobCustomerDetail)],
    ]);
  }

  private async getUserApplication(customer: Customer, appVersion?: string): Promise<UserApplication> {
    const [lenderApplications, defaultApplyAction] = await Promise.all([
      this.getLenderApplications(customer, appVersion),
      NonCardedCustomerCtaService.getApplyNowCtaAction(customer, 'DEFAULT', appVersion),
    ]);

    return {
      lenderApplications,
      postFdLender: this.getPostFdLender(lenderApplications),
      isEligibleForYesNovio: !!customer.meta?.isEligibleForYesNovio,
      defaultApplyAction,
      hasWorkInProgressApplication: [...lenderApplications.values()].some(
        (application) => application.isWorkInProgress,
      ),
      continueActionsByLender: await this.getContinueActionsByLender(customer, lenderApplications, appVersion),
    };
  }

  private getCardCta({
    lender,
    cardName,
    customer,
    userApplication,
  }: {
    lender: LenderEnum;
    cardName: string;
    customer: Customer;
    userApplication: UserApplication;
  }): NovioCardCatalogCtaType {
    const {
      postFdLender,
      isEligibleForYesNovio,
      lenderApplications,
      defaultApplyAction,
      hasWorkInProgressApplication,
      continueActionsByLender,
    } = userApplication;

    const lenderApplication = lenderApplications.get(lender);
    const lenderStatus = lenderApplication?.status;
    const isLenderWorkInProgress = !!lenderApplication?.isWorkInProgress;

    if (lender === LenderEnum.YES_NOVIO && lenderStatus === CustomerNovioCardStatus.NOT_ELIGIBLE) {
      return this.getNotEligibleCardCta(cardName, lender, customer);
    }

    const isCrossLenderBlocked = postFdLender && lender !== postFdLender;

    const isTerminalStatus =
      !!lenderApplication?.isCardClosed ||
      (!!lenderStatus &&
        [CustomerNovioCardStatus.REJECTED, CustomerNovioCardStatus.CARD_CLOSED].includes(lenderStatus));

    const isYesPreApplyIneligible =
      lender === LenderEnum.YES_NOVIO &&
      !isEligibleForYesNovio &&
      lenderStatus !== CustomerNovioCardStatus.REJECTED &&
      !isLenderWorkInProgress;

    const isActiveContinue = isLenderWorkInProgress && !isCrossLenderBlocked && !isTerminalStatus;

    const isCardClosed = !!lenderApplication?.isCardClosed || lenderStatus === CustomerNovioCardStatus.CARD_CLOSED;
    const isRejected = lenderStatus === CustomerNovioCardStatus.REJECTED;

    let label: NovioCardCtaLabelEnum;
    if (isCardClosed) {
      label = NovioCardCtaLabelEnum.CARD_CLOSED;
    } else if (isRejected) {
      label = NovioCardCtaLabelEnum.REJECTED;
    } else if (isActiveContinue) {
      label = NovioCardCtaLabelEnum.CONTINUE;
    } else {
      label = NovioCardCtaLabelEnum.APPLY_NOW;
    }
    const sbmVersion = customer.customerSbmLeadDetails?.sbmVersion ?? customer.sbmVersion;
    const lenderApplyScreen = NonCardedCustomerCtaService.getLenderApplyScreen(lender, sbmVersion);

    const baseCtaAction = (isActiveContinue ? continueActionsByLender.get(lender) : defaultApplyAction) ?? {
      screen: lenderApplyScreen,
      target: OfferBannerTargetEnum.INAPP,
      targetUrl: '',
      event: {
        eventName: 'button_clicked' as const,
        analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'] as const,
        eventProperties: { buttonName: label },
      },
    };

    const navigationEvent: ComponentActionType['event'] = {
      eventName: NovioCardEventEnum.APPLY_NOW_NOVIO_CARDS,
      analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
      eventProperties: { cardName },
    };

    let action: ComponentActionType;

    if (baseCtaAction.screen && SHARED_CARD_PICKER_SCREENS.has(baseCtaAction.screen)) {
      action = {
        target: baseCtaAction.target,
        screen: baseCtaAction.screen,
        targetUrl: baseCtaAction.targetUrl || undefined,
        event: navigationEvent,
      };
    } else if (
      baseCtaAction.target === OfferBannerTargetEnum.WEBVIEW &&
      baseCtaAction.targetUrl &&
      YES_NOVIO_LENDER_IDS.has(lender)
    ) {
      action = {
        target: baseCtaAction.target,
        targetUrl: baseCtaAction.targetUrl,
        screen: baseCtaAction.screen ?? undefined,
        event: navigationEvent,
      };
    } else {
      const ctaLender = baseCtaAction.screen ? LENDER_APPLY_SCREENS[baseCtaAction.screen] : undefined;
      action = {
        target: OfferBannerTargetEnum.INAPP,
        screen: ctaLender && ctaLender === lender && baseCtaAction.screen ? baseCtaAction.screen : lenderApplyScreen,
        event: navigationEvent,
      };
    }

    const isUnappliedLender = lenderStatus === CustomerNovioCardStatus.NOT_INITIATED;

    const enabled =
      !isCrossLenderBlocked &&
      !isTerminalStatus &&
      !isYesPreApplyIneligible &&
      (isActiveContinue || isUnappliedLender || hasWorkInProgressApplication);

    const isPostFdCrossLenderBlocked = !!postFdLender && lender !== postFdLender && !enabled;
    return {
      label,
      visible: true,
      enabled,
      action,
      ...(isPostFdCrossLenderBlocked
        ? {
            message: 'Another application is already in progress. Please continue with the same.',
          }
        : {}),
    };
  }

  private getActiveCardVariantForLender(
    lenderGroup: LenderEnum,
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
  ): SecuredCreditCardVariantEnum | null {
    if (!MULTI_VARIANT_LENDER_GROUPS.has(lenderGroup)) {
      return null;
    }

    switch (lenderGroup) {
      case LenderEnum.DCB_NOVIO:
        return customer.customerDcbLeadDetails?.creditCardVariant ?? null;
      case LenderEnum.IOB_NOVIO:
        return iobCustomerDetail?.creditCardVariant ?? null;
      default:
        return null;
    }
  }

  private getLenderApplication(
    lenderGroup: LenderEnum,
    status: CustomerNovioCardStatus,
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
  ): LenderApplication {
    const isLeadExpired = this.isLeadExpired(lenderGroup, customer, iobCustomerDetail);

    return {
      lenderGroup,
      status,
      isWorkInProgress: !isLeadExpired && WIP_STATUSES.has(status),
      activeCardVariant: this.getActiveCardVariantForLender(lenderGroup, customer, iobCustomerDetail),
      isPostFixedDeposit: this.isPostFixedDeposit(lenderGroup, customer, iobCustomerDetail),
      isFixedDepositRefunded: this.isFixedDepositRefunded(lenderGroup, customer, iobCustomerDetail),
      isCardClosed: this.isCardClosed(lenderGroup, customer),
      isLeadExpired,
      isYesBankApproved: this.isYesBankApproved(customer),
      terminalStatusDate: this.getTerminalStatusDate(lenderGroup, status, customer, iobCustomerDetail),
    };
  }

  private getPostFdLender(lenderApplications: Map<LenderEnum, LenderApplication>): LenderEnum | null {
    for (const lenderApplication of lenderApplications.values()) {
      if (lenderApplication.isPostFixedDeposit && !lenderApplication.isFixedDepositRefunded) {
        return lenderApplication.lenderGroup;
      }
    }

    return null;
  }

  private async getContinueActionsByLender(
    customer: Customer,
    lenderApplications: Map<LenderEnum, LenderApplication>,
    appVersion?: string,
  ): Promise<Map<LenderEnum, NonCardedCustomerCtaActionType>> {
    const continueActions = new Map<LenderEnum, NonCardedCustomerCtaActionType>();

    await Promise.all(
      novioLenderGroup.map(async (lenderGroup) => {
        if (!lenderApplications.get(lenderGroup)?.isWorkInProgress) {
          return;
        }

        continueActions.set(lenderGroup, await this.getContinueActionForLender(lenderGroup, customer, appVersion));
      }),
    );

    return continueActions;
  }

  private async getContinueActionForLender(
    lenderGroup: LenderEnum,
    customer: Customer,
    appVersion?: string,
  ): Promise<NonCardedCustomerCtaActionType> {
    const continueEvent: NonCardedCustomerCtaActionType['event'] = {
      eventName: 'button_clicked',
      analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
      eventProperties: { buttonName: NovioCardCtaLabelEnum.CONTINUE },
    };

    switch (lenderGroup) {
      case LenderEnum.SBM:
        return {
          screen: SbmScreenResolver.getLandingScreen(customer),
          target: OfferBannerTargetEnum.INAPP,
          targetUrl: '',
          event: continueEvent,
        };

      case LenderEnum.DCB_NOVIO:
        return {
          screen: CustomerScreenEnum.DCB_SDK_LANDING_MODULE,
          target: OfferBannerTargetEnum.INAPP,
          targetUrl: '',
          event: continueEvent,
        };

      case LenderEnum.YES_NOVIO: {
        const yesLead = customer.customerYesBankLeadDetails;
        if (yesLead && yesLead.status !== YesCustomerStatusEnum.REJECTED) {
          return {
            screen: null,
            target: OfferBannerTargetEnum.WEBVIEW,
            targetUrl: YesBankCustomerService.getResumeLinkByLeadId(yesLead.credilioLeadId),
            event: continueEvent,
          };
        }

        return {
          screen: CustomerScreenEnum.YES_BANK_PROFILE_BOTTOM_SHEET,
          target: OfferBannerTargetEnum.INAPP,
          targetUrl: '',
          event: continueEvent,
        };
      }

      case LenderEnum.IOB_NOVIO: {
        const { screen } = await IobCustomerService.checkScreen(customer, appVersion);
        return { screen, target: OfferBannerTargetEnum.INAPP, targetUrl: '', event: continueEvent };
      }

      default:
        return {
          screen: NonCardedCustomerCtaService.getLenderApplyScreen(
            lenderGroup,
            customer.customerSbmLeadDetails?.sbmVersion ?? customer.sbmVersion,
          ),
          target: OfferBannerTargetEnum.INAPP,
          targetUrl: '',
          event: continueEvent,
        };
    }
  }

  public async hasAnyNovioCardIssued(
    customer: Customer,
    iobCustomerDetail?: IobCustomerDetail | null,
  ): Promise<boolean> {
    const isSbmIssued = !!customer.customerSbmLeadDetails?.cardIssued && !customer.customerSbmSummary?.cardClosed;
    const isDcbIssued = !!customer.customerDcbLeadDetails?.cardIssued && !customer.customerDcbSummary?.cardClosed;
    const isYesIssued = customer.customerYesBankLeadDetails?.status === YesCustomerStatusEnum.CARD_ISSUED;
    if (!iobCustomerDetail) {
      iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    }
    const isIobIssued = iobCustomerDetail?.status === IobStatusEnum.CARD_ISSUED;

    return isSbmIssued || isDcbIssued || isYesIssued || isIobIssued;
  }

  private isPostFixedDeposit(
    lenderGroup: LenderEnum,
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
    ignoreYesPostFd = false,
  ): boolean {
    switch (lenderGroup) {
      case LenderEnum.SBM: {
        const status = customer.customerSbmLeadDetails?.status;
        return !!status && SbmPostFdStatuses.includes(status) && !customer.customerSbmSummary?.cardClosed;
      }

      case LenderEnum.DCB_NOVIO: {
        const status = customer.customerDcbLeadDetails?.status;
        return !!status && DcbPostFdStatuses.includes(status) && !customer.customerDcbSummary?.cardClosed;
      }

      case LenderEnum.IOB_NOVIO:
        return !!iobCustomerDetail && IobPostFdStatuses.includes(iobCustomerDetail.status);

      case LenderEnum.YES_NOVIO:
        return (
          !!customer.meta?.isEligibleForYesNovio &&
          !ignoreYesPostFd &&
          [YesCustomerStatusEnum.INITIATED].includes(customer?.customerYesBankLeadDetails?.status) &&
          YesBankPostApprovedSubStatuses.includes(customer?.customerYesBankLeadDetails?.subStatus)
        );

      default:
        return false;
    }
  }

  private isFixedDepositRefunded(
    lenderGroup: LenderEnum,
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
  ): boolean {
    switch (lenderGroup) {
      case LenderEnum.SBM: {
        const subStatus = customer.customerSbmLeadDetails?.subStatus as CredilioGildSubStatusEnum | undefined;
        return !!subStatus && SBM_FD_REFUNDED_SUB_STATUSES.has(subStatus);
      }

      case LenderEnum.DCB_NOVIO: {
        const subStatus = customer.customerDcbLeadDetails?.subStatus as DcbCustomerSubStatusEnum | undefined;
        return !!subStatus && DCB_FD_REFUNDED_SUB_STATUSES.has(subStatus);
      }

      case LenderEnum.IOB_NOVIO:
        return iobCustomerDetail?.status === IobStatusEnum.APPLICATION_REJECTED;

      default:
        return false;
    }
  }

  private isCardClosed(lenderGroup: LenderEnum, customer: Customer): boolean {
    switch (lenderGroup) {
      case LenderEnum.SBM:
        return !!customer.customerSbmSummary?.cardClosed;
      case LenderEnum.DCB_NOVIO:
        return !!customer.customerDcbSummary?.cardClosed;
      default:
        return false;
    }
  }

  private isLeadExpired(
    lenderGroup: LenderEnum,
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
  ): boolean {
    switch (lenderGroup) {
      case LenderEnum.SBM:
        return customer.customerSbmLeadDetails?.status === CredilioGildStatusEnum.LEAD_EXPIRED;
      case LenderEnum.DCB_NOVIO:
        return customer.customerDcbLeadDetails?.status === DcbCustomerStatusEnum.LEAD_EXPIRED;
      case LenderEnum.YES_NOVIO:
        return customer.customerYesBankLeadDetails?.status === YesCustomerStatusEnum.LEAD_EXPIRED;
      case LenderEnum.IOB_NOVIO:
        return [IobStatusEnum.LEAD_EXPIRED].includes(iobCustomerDetail?.status as IobStatusEnum);
      default:
        return false;
    }
  }

  private isYesBankApproved(customer: Customer): boolean {
    const yesLead = customer.customerYesBankLeadDetails;
    return yesLead?.status === YesCustomerStatusEnum.CARD_ISSUED;
  }

  private getTerminalStatusDate(
    lenderGroup: LenderEnum,
    status: CustomerNovioCardStatus,
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
  ): DateTime | null {
    if (status === CustomerNovioCardStatus.REJECTED) {
      switch (lenderGroup) {
        case LenderEnum.SBM:
          return (
            this.parseDateValue(customer.customerSbmSummary?.permanentRejectionDate) ??
            this.parseIsoDate(customer.customerSbmLeadDetails?.meta?.rejectedDate) ??
            null
          );
        case LenderEnum.DCB_NOVIO:
          return (
            this.parseDateValue(customer.customerDcbSummary?.permanentRejectionDate) ??
            this.parseIsoDate(customer.customerDcbLeadDetails?.meta?.rejectedDate) ??
            null
          );
        case LenderEnum.YES_NOVIO:
          return this.parseDateValue(customer.customerYesBankLeadDetails?.rejectionDate) ?? null;
        case LenderEnum.IOB_NOVIO:
          return this.parseDateValue(iobCustomerDetail?.rejectedDate);
        default:
          return null;
      }
    }

    if (this.isCardClosed(lenderGroup, customer)) {
      switch (lenderGroup) {
        case LenderEnum.SBM:
          return customer.customerSbmSummary?.cardClosedDate
            ? DateTime.fromJSDate(customer.customerSbmSummary.cardClosedDate)
            : null;
        case LenderEnum.DCB_NOVIO:
          return customer.customerDcbSummary?.cardClosedDate
            ? DateTime.fromJSDate(customer.customerDcbSummary.cardClosedDate)
            : null;
        default:
          return null;
      }
    }

    return null;
  }

  private parseIsoDate(value?: string | null): DateTime | null {
    if (!value) {
      return null;
    }

    const parsed = DateTime.fromISO(value);
    return parsed.isValid ? parsed : null;
  }

  private parseDateValue(value?: DateTime | Date | string | null): DateTime | null {
    if (!value) {
      return null;
    }

    if (DateTime.isDateTime(value)) {
      return value.isValid ? value : null;
    }

    if (value instanceof Date) {
      const parsed = DateTime.fromJSDate(value);
      return parsed.isValid ? parsed : null;
    }

    return this.parseIsoDate(value);
  }

  private getNotEligibleCardCta(cardName: string, lender: LenderEnum, customer: Customer): NovioCardCatalogCtaType {
    const sbmVersion = customer.customerSbmLeadDetails?.sbmVersion ?? customer.sbmVersion;

    return {
      label: NovioCardCtaLabelEnum.NOT_ELIGIBLE,
      visible: true,
      enabled: false,
      action: {
        target: OfferBannerTargetEnum.INAPP,
        screen: NonCardedCustomerCtaService.getLenderApplyScreen(lender, sbmVersion),
        event: {
          eventName: NovioCardEventEnum.APPLY_NOW_NOVIO_CARDS,
          analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
          eventProperties: { cardName },
        },
      },
    };
  }
}

export default new NovioCardsService();
