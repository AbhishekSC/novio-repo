import ScreenView from 'App/Models/ScreenView';
import {
  ComponentDataIdEnum,
  UserCategoryEnum,
  ComponentDataValuesType,
  sbmProgressBarStatusMapping,
  sbmProgressBarDetails,
  SbmProgressBarStageEnum,
  ComponentTypeEnum,
  ScreenViewType,
  RewardsUserCategoryEnum,
  ComponentItemType,
  SbmCardButtonActionMapping,
  SbmCardButtonActionEnum,
  NoRecommendationTilesColorEnum,
  NotEligibleDetailsTypeEnum,
  NotEligibleTitleDescriptionConfig,
  NotEligibleDetailsDataType,
  NotEligibleActionDataType,
  BureauScoreProjectionMapping,
  yesProgressBarStatusMapping,
  yesProgressBarDetails,
  YesProgressBarStageEnum,
  TargetEnum,
  AppThemeEnum,
  DcbProgressBarStageEnum,
  dcbProgressBarStatusMapping,
  dcbProgressBarDetails,
  DcbCardButtonActionEnum,
  DcbCardButtonActionMapping,
  AnalyticsToolsEnum,
  iobProgressBarDetails,
  iobProgressBarStatusMapping,
  IobProgressBarStageEnum,
  IobCardButtonActionEnum,
  IobCardButtonActionMapping,
  DISCOVERY_USER_HIDDEN_COMPONENTS,
} from 'Contracts/enums/ScreenView';
import ComponentData from 'App/Models/ComponentData';
import Customer from 'App/Models/Customer';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum, SpenseModuleEnum } from 'Contracts/enums/SbmSpense';
import RewardsService, { CustomerRewardBalanceType, VoucherMasterResponseType } from './RewardsService';
import { DateTime } from 'luxon';
import {
  CustomerEmploymentTypeEnum,
  CustomerScreenEnum,
  NovioLenderEnum,
  SecuredCardVariationEnum,
} from 'Contracts/enums/Customer';
import { OfferBannerTargetEnum, OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import OfferBannerService from './OfferBannerService';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import Redis from '@ioc:Adonis/Addons/Redis';
import RewardMilestoneService from './RewardMilestoneService';
import CustomerWalletService from './CustomerWalletService';
import _ from 'lodash';
import { RewardMilestoneDataType, RewardMilestoneTierEnum } from 'App/Models/RewardMilestone';
import BureauReportService from './BureauReportService';
import CustomerSpenseService from './CustomerSpenseService';
import BureauReport from 'App/Models/BureauReport';
import { YesBankCreditCardSubStatusEnum, YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import CustomerScreenViewService from './CustomerScreenViewService';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import EventActionMappingService from './EventActionMappingService';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import { SpenseDecryptedDataType } from 'Contracts/types/Spense';
import { LenderEnum } from 'Contracts/enums/Lender';
import DcbTimeline from 'App/Models/DcbTimeline';
import { DcbSpenseDecryptedDataType } from 'Contracts/types/DcbSpense';
import { DcbCustomerSubStatusEnum, DcbCustomerStatusEnum } from 'Contracts/enums/DcbSpense';
import DcbSpenseService from './DcbSpenseService';
import { DcbCardBinMapping, IobCardBinMapping } from 'Contracts/constants/SecuredCards';
import VoucherMaster from 'App/Models/VoucherMaster';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';
import VoucherPricingService, { VoucherPricingTierEnum } from './VoucherPricingService';
import Database from '@ioc:Adonis/Lucid/Database';
import { RewardsCategoryFilterEnum } from 'Contracts/enums/Rewards';
import { RewardsCategoryFilterMap } from 'Contracts/constants/Rewards';
import { SecuredCreditCardVariantEnum, YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';
import { MIN_COINS_THRESHOLD } from 'Contracts/constants/OnArrival';
import Utils from 'App/Utils/Utils';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import CustomerService from 'App/Services/CustomerService';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import OnArrivalHelperService from './OnArrival/OnArrivalHelperService';
import IobStatusActionMapping from 'App/Models/IobStatusActionMapping';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerService from 'App/Services/IobCustomerService';
import { IobModuleEnum, IobStatusEnum } from 'Contracts/enums/Iob';
import IobSimBindingService from 'App/Services/IobSimBindingService';
import {
  HomePageApplicationItemType,
  HomePageJourneyHeaderContentType,
  HomePageNovioApplicationType,
} from 'Contracts/types/NovioCards';
import { HomePageApplicationTypeEnum } from 'Contracts/enums/NovioCards';
import CustomerEventActionMapping from 'App/Models/CustomerEventActionMapping';
import type { ScreenViewResponseType } from 'App/Services/CustomerScreenViewService';
import NovioCardsService from 'App/Services/NovioCardsService';
import YesBankStatusActionMapping from 'App/Models/YesBankStatusActionMapping';
import Env from '@ioc:Adonis/Core/Env';
import SbmScreenResolver from 'App/Utils/SbmScreenResolver';
import OnArrivalService from 'App/Services/OnArrival/OnArrivalService';

type AppBarDetailsType = {
  profileDetails: ComponentDataValuesType;
  rewardsDetails: ComponentDataValuesType;
  notificationDetails: ComponentDataValuesType;
};

export type CTReplaceableBannerType = {
  welcomeOfferBanners: ComponentDataIdEnum[];
  promotionalBanners: ComponentDataIdEnum[];
  moneyBackGuaranteeBanners: ComponentDataIdEnum[];
};

export type CTReplaceableBannerLengthType = {
  welcomeOfferBannersLength: number;
  promotionalBannersLength: number;
  moneyBackGuaranteeBannersLength: number;
};

// Components to hide for discovery users (non-registered users exploring the app)

export type ScreenViewFilterType = {
  screen: CustomerScreenEnum;
  categoryType?: UserCategoryEnum | RewardsUserCategoryEnum;
  appTheme?: AppThemeEnum;
};

class ScreenViewService {
  public async getAll(): Promise<ScreenView[]> {
    let data = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.SCREEN_VIEW);
    if (!data) {
      data = await ScreenView.query();
      data = data.map((row: ScreenView) => row.toObject());
      await Cache.viaStorage('redis')
        .tags(CacheKeyEnum.SCREEN_VIEW)
        .put(CacheKeyEnum.SCREEN_VIEW, data, CacheDurationEnum.ONE_DAY);
    }
    return data;
  }

  public async filterScreenViewByScreenAndUserCategoryIdAndTheme(
    screen = CustomerScreenEnum.CUSTOMER_DASHBOARD,
    categoryType: UserCategoryEnum | RewardsUserCategoryEnum,
    customer: Customer | null,
    appTheme: AppThemeEnum,
    appVersion?: string,
  ): Promise<ScreenView> {
    await customer?.load('mobile');
    const screenViews = await this.getAll();
    const sbmNovioCardStatus = customer
      ? await CustomerScreenViewService.getSbmNovioStatus(customer, appVersion)
      : null;
    const dcbNovioCardStatus = customer
      ? await CustomerScreenViewService.getDcbNovioStatus(customer, appVersion)
      : null;
    const iobNovioStatus = customer ? await CustomerScreenViewService.getIobNovioStatus(customer) : null;
    const iobCustomerDetail = customer ? await IobCustomerDetail.findOneBy({ customerId: customer.id }) : null;
    const eligibleForUpi = customer ? await CustomerService.eligibleForUpi(customer) : false;

    const lookupCategory =
      screen === CustomerScreenEnum.NOVIO_CARDS ? UserCategoryEnum.SECURED_CARD_NEW_USER : categoryType;
    const lookupTheme = screen === CustomerScreenEnum.NOVIO_CARDS ? AppThemeEnum.DARK : appTheme;

    const currentScreenView = screenViews.find(
      (view) => view.userCategory === lookupCategory && view.screen === screen && lookupTheme === view.theme,
    );

    const lenderStatuses = [sbmNovioCardStatus, dcbNovioCardStatus, iobNovioStatus];
    const hasPostFdOrVkycInProgress = lenderStatuses.includes(CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS);
    const hasRejectedLender = lenderStatuses.includes(CustomerNovioCardStatus.REJECTED);
    const yesBankLeadDetails = customer?.customerYesBankLeadDetails;
    const isYesAceVariant =
      !!yesBankLeadDetails &&
      (!yesBankLeadDetails.creditCardVariant ||
        yesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_ACE);
    const isYesBankIntermediateAceUser =
      !!customer &&
      isYesAceVariant &&
      (categoryType as UserCategoryEnum) === UserCategoryEnum.YES_BANK_INTERMEDIATE_USER;
    const isYesBankCardIssuedAceUser =
      !!customer &&
      isYesAceVariant &&
      (categoryType as UserCategoryEnum) === UserCategoryEnum.YES_BANK_CARD_ISSUED_USER;
    const cardUpiRegistrationPopupState = customer
      ? await this.getCardUpiRegistrationPopupState(customer, iobCustomerDetail, appVersion)
      : { shouldShow: false, hasActivatedUpi: false };

    if (currentScreenView?.componentDetails?.data?.length) {
      currentScreenView.componentDetails.data = currentScreenView.componentDetails.data.filter((component) => {
        if (
          screen === CustomerScreenEnum.NOT_ELIGIBLE_SCREEN &&
          component.componentType === ComponentTypeEnum.TEXT_BANNER
        ) {
          return false;
        }

        if (
          !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.REFER_AND_EARN_ROLLOUT_APP_VERSION) &&
          component.componentType === ComponentTypeEnum.REFER_AND_EARN_V2
        ) {
          return false;
        }

        if (
          !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.ENABLE_UPI_SHORTCUT_ROLLOUT_APP_VERSION) &&
          [ComponentTypeEnum.ENABLE_UPI_SHORTCUT, ComponentTypeEnum.MY_PROFILE_UPI_SHORTCUT].includes(
            component.componentType,
          )
        ) {
          return false;
        }

        if (
          isYesBankIntermediateAceUser &&
          [
            ComponentTypeEnum.SBM_CARD_BENEFITS_SECTION,
            ComponentTypeEnum.BENEFIT_TAGS_SECTION,
            ComponentTypeEnum.IMAGE_INFO_BANNER,
            ComponentTypeEnum.REWARD_EARN_RATES_SECTION,
            ComponentTypeEnum.REFER_AND_EARN_V2,
            ComponentTypeEnum.UPI_AND_CARDS_SECTION,
          ].includes(component.componentType)
        ) {
          return false;
        }

        // For discovery users (no customer), filter out UPI and related components
        if (
          !customer &&
          [
            ComponentTypeEnum.MONEY_TRANSFER,
            ComponentTypeEnum.QR_DETAILS,
            ComponentTypeEnum.REWARDS_LINK_CARD,
            ComponentTypeEnum.MY_PROFILE_ADD_CARD,
            ComponentTypeEnum.UPI_AND_CARDS_SECTION,
          ].includes(component.componentType)
        ) {
          return false;
        }

        if (
          !eligibleForUpi &&
          [
            ComponentTypeEnum.MONEY_TRANSFER,
            ComponentTypeEnum.QR_DETAILS,
            ComponentTypeEnum.REWARDS_LINK_CARD,
            ComponentTypeEnum.MY_PROFILE_ADD_CARD,
            ...(isYesBankCardIssuedAceUser ? [] : [ComponentTypeEnum.UPI_AND_CARDS_SECTION]),
          ].includes(component.componentType)
        ) {
          return false;
        }

        if (
          component.componentType === ComponentTypeEnum.SBM_CARD_APPROVAL &&
          hasRejectedLender &&
          !hasPostFdOrVkycInProgress
        ) {
          return false;
        }

        if (component.componentType === ComponentTypeEnum.SBM_CARD_REJECTION && hasPostFdOrVkycInProgress) {
          return false;
        }

        if (component.componentType === ComponentTypeEnum.CARD_SETUP) {
          if (!customer) {
            return false; // Hide card setup for discovery users
          }
          return (
            (customer.customerDcbLeadDetails?.cardIssued && !customer.customerDcbSummary?.virtualCardActivated) ||
            (customer.customerSbmLeadDetails?.cardIssued && !customer.customerSbmSummary?.virtualCardActivated) ||
            (iobCustomerDetail?.cardIssued && !iobCustomerDetail?.virtualCardActivated) ||
            this.shouldShowYesCardSetup(customer)
          );
        }

        if (component.componentType === ComponentTypeEnum.CARD_UPI_REGISTRATION_POPUP) {
          return cardUpiRegistrationPopupState.shouldShow;
        }

        // Filter out components hidden for discovery users
        if (
          component.componentType &&
          categoryType === UserCategoryEnum.DISCOVERY_USER &&
          DISCOVERY_USER_HIDDEN_COMPONENTS.includes(component.componentType)
        ) {
          return false;
        }

        // Filter out ON_ARRIVAL_FLIGHT_BOOKING if app version is not eligible
        if (component.componentType === ComponentTypeEnum.ON_ARRIVAL_FLIGHT_BOOKING && appVersion) {
          const isEligibleByAppVersion = Utils.isAppVersionGreaterOrEqualToBaseVersion(
            appVersion,
            Utils.ON_ARRIVAL_FLIGHT_BOOKING_MIN_APP_VERSION,
          );

          if (!isEligibleByAppVersion) {
            return false;
          }
        }

        if (component.componentType === ComponentTypeEnum.ON_ARRIVAL_FLIGHT_BOOKING && !customer) {
          return false;
        }

        return true;
      });
    }

    return currentScreenView as ScreenView;
  }

  public async updateRewardsOffers(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customerScreenViewData: ScreenViewType[],
    customer: Customer,
    coinsInfo: CustomerRewardBalanceType,
    appVersion?: string,
  ): Promise<void> {
    const shouldUseVoucherMasterV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);
    let effectivePricingTier = VoucherPricingTierEnum.NON_CARDED;
    const customerBalance = coinsInfo.coins + coinsInfo.promoCoins;

    if (shouldUseVoucherMasterV2) {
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
      if (!customer.customerSbmSummary) {
        loadPromises.push(customer.load('customerSbmSummary'));
      }
      if (!customer.customerDcbSummary) {
        loadPromises.push(customer.load('customerDcbSummary'));
      }

      await Promise.all(loadPromises);

      const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

      const pricingTier = VoucherPricingService.getCustomerPricingTier({
        customerSbmLeadDetails: customer.customerSbmLeadDetails,
        customerDcbLeadDetails: customer.customerDcbLeadDetails,
        customerYesBankLeadDetails: customer.customerYesBankLeadDetails,
        customerSbmSummary: customer.customerSbmSummary,
        customerDcbSummary: customer.customerDcbSummary,
        customerIobLeadDetails: iobCustomerDetail
          ? { isCardIssued: iobCustomerDetail.cardIssued, fdAmount: iobCustomerDetail.meta?.fdAmount }
          : null,
      });
      effectivePricingTier = pricingTier;
    }

    for (const component of customerScreenViewData) {
      if (
        [
          ComponentTypeEnum.REWARD_OFFERS,
          ComponentTypeEnum.DARK_REWARD_OFFERS,
          ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL,
        ].includes(component.componentType)
      ) {
        // Extract all component IDs from items (both old and new format)
        const allComponentIds: ComponentDataIdEnum[] = [];

        component.items.forEach((item) => {
          // New nested format with componentIds
          if (item.componentIds && Array.isArray(item.componentIds) && item.componentIds.length > 0) {
            item.componentIds.forEach((subItem) => {
              if (subItem?.id) {
                allComponentIds.push(subItem.id);
              }
            });
          }
          // Old format - backward compatibility
          else if (item.id) {
            allComponentIds.push(item.id);
          }
        });

        const itemCount = allComponentIds.length;
        const { data } = shouldUseVoucherMasterV2
          ? await RewardsService.getAllRewardsV2({
              mobile: customer.mobile,
              page: 1,
              limit: itemCount,
              coinsInfo,
              appVersion,
            })
          : await RewardsService.getAllRewards({
              mobile: customer.mobile,
              page: 1,
              limit: itemCount,
              coinsInfo,
              appVersion,
            });
        for (let index = 0; index < itemCount; index++) {
          const componentId = allComponentIds[index];
          const itemData = components[componentId];

          if (itemData && data[index]) {
            itemData.values = {
              ...data[index],
              action: itemData.values.action,
            } as unknown as ComponentDataValuesType;
            components[componentId] = itemData;
          }
        }

        if (
          [ComponentTypeEnum.DARK_REWARD_OFFERS, ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL].includes(
            component.componentType,
          )
        ) {
          const maxVoucherSaving = shouldUseVoucherMasterV2
            ? await this.getMaxVoucherSavingV2(effectivePricingTier, customerBalance)
            : await VoucherMaster.query()
                .select(VoucherMaster.columnName('savings'))
                .where(VoucherMaster.columnName('isActive'), true)
                .orderBy(VoucherMaster.columnName('savings'), 'desc')
                .first();

          const maxSavings = maxVoucherSaving?.savings ?? 0;
          const formattedMax = Number.isInteger(maxSavings)
            ? `${maxSavings}`
            : `${maxSavings.toFixed(2).replace(/\.00$/, '')}`;
          const replacedValue = `${formattedMax}%`;

          if (component.data?.title) {
            component.data = {
              ...component.data,
              title: component?.data?.title?.replace('#parameter#', replacedValue),
            };
          }

          if (
            component.componentType === ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL &&
            Array.isArray(component.data?.titleHighlightedWords)
          ) {
            component.data = {
              ...component.data,
              titleHighlightedWords: component?.data?.titleHighlightedWords?.map((word) => ({
                ...word,
                text: word.text.replace('#parameter#', replacedValue),
              })),
            };
          }
        }
      }
    }
  }

  public async removeCardCtaIfCardClosed(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const darkSbmCardComponent = components[ComponentDataIdEnum.DARK_SBM_CREDIT_CARD_DETAILS];
    if (darkSbmCardComponent) {
      if (customer.customerSbmSummary?.cardClosed) {
        this.removeComponentDataById(components, ComponentDataIdEnum.CREDIT_LIMIT_UPGRADE);
        this.removeComponentDataById(components, ComponentDataIdEnum.SBM_PAY_BILL);
      }
    }

    const darkDcbCardComponent = components[ComponentDataIdEnum.DCB_CREDIT_CARD_DETAILS];
    if (darkDcbCardComponent) {
      if (customer.customerDcbSummary?.cardClosed) {
        this.removeComponentDataById(components, ComponentDataIdEnum.DCB_CREDIT_LIMIT_UPGRADE);
        this.removeComponentDataById(components, ComponentDataIdEnum.DCB_PAY_BILL);
      }
    }

    const iobCardComponent = components[ComponentDataIdEnum.IOB_CREDIT_CARD_DETAILS];
    if (iobCardComponent) {
      const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
      if (iobCustomerDetail?.cardClosed) {
        this.removeComponentDataById(components, ComponentDataIdEnum.IOB_CREDIT_LIMIT_UPGRADE);
        this.removeComponentDataById(components, ComponentDataIdEnum.IOB_PAY_BILL);
      }
    }
  }

  public async updateCardInfo(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<void> {
    const darkSbmCardComponent = components[ComponentDataIdEnum.DARK_SBM_CREDIT_CARD_DETAILS];
    if (darkSbmCardComponent) {
      const updateComponent = await this.updateDarkSBMCardInfo(darkSbmCardComponent, customer, simBindingSignature);
      components[ComponentDataIdEnum.DARK_SBM_CREDIT_CARD_DETAILS] = updateComponent;
    }

    const darkDcbCardComponent = components[ComponentDataIdEnum.DCB_CREDIT_CARD_DETAILS];
    if (darkDcbCardComponent) {
      const updateComponent = await this.updateDarkDCBCardInfo(darkDcbCardComponent, customer, simBindingSignature);
      components[ComponentDataIdEnum.DCB_CREDIT_CARD_DETAILS] = updateComponent;
    }

    const iobCardComponent = components[ComponentDataIdEnum.IOB_CREDIT_CARD_DETAILS];
    const iobLeadDetails = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    if (iobCardComponent && iobLeadDetails) {
      const updateComponent = await this.updateIobCardInfo(iobCardComponent, iobLeadDetails, simBindingSignature);
      components[ComponentDataIdEnum.IOB_CREDIT_CARD_DETAILS] = updateComponent;
    }

    const yesBankCardInfo = components[ComponentDataIdEnum.YES_BANK_CREDIT_CARD_DETAILS];
    if (yesBankCardInfo) {
      yesBankCardInfo.values.customerName = customer?.fullName;
      if (!yesBankCardInfo.values.action) {
        yesBankCardInfo.values.action = {};
      }

      components[ComponentDataIdEnum.YES_BANK_CREDIT_CARD_DETAILS] = yesBankCardInfo;
    }

    const yesBankCardDetails = components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS];
    if (yesBankCardDetails) {
      yesBankCardDetails.values.customerName = customer?.fullName;
      if (!yesBankCardDetails.values.action) {
        yesBankCardDetails.values.action = {};
      }
      components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS] = yesBankCardDetails;
    }

    this.updateYesBankDarkCardInfo(components, customer);

    const notEligibleCardInfo = components[ComponentDataIdEnum.SBM_CREDIT_CARD_APPLY_NOW];
    if (notEligibleCardInfo) {
      const updateCardInfo = this.updateNotEligibleCardInfo(notEligibleCardInfo, customer);
      components[ComponentDataIdEnum.SBM_CREDIT_CARD_APPLY_NOW] = updateCardInfo;
    }
  }

  public async updatePaybillInfo(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<void> {
    const sbmPaybillComponent = components[ComponentDataIdEnum.SBM_PAY_BILL];
    if (sbmPaybillComponent) {
      const updateComponent = await this.updateSBMPaybillInfo(sbmPaybillComponent, customer, simBindingSignature);
      components[ComponentDataIdEnum.SBM_PAY_BILL] = updateComponent;
    }

    const dcbPaybillComponent = components[ComponentDataIdEnum.DCB_PAY_BILL];
    if (dcbPaybillComponent) {
      const updateComponent = await this.updateDCBPaybillInfo(dcbPaybillComponent, customer, simBindingSignature);
      components[ComponentDataIdEnum.DCB_PAY_BILL] = updateComponent;
    }

    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    const iobPaybillComponent = components[ComponentDataIdEnum.IOB_PAY_BILL];
    if (iobPaybillComponent && iobCustomerDetail) {
      const updateComponent = await this.updateIobPaybillInfo(
        iobPaybillComponent,
        iobCustomerDetail,
        simBindingSignature,
      );
      components[ComponentDataIdEnum.IOB_PAY_BILL] = updateComponent;
    }
  }

  public async updateCardApprovalOrRejectionInfo(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const approvalInProgressComponent = components[ComponentDataIdEnum.SBM_CREDIT_CARD_APPROVAL_IN_PROGRESS];
    const rejectedComponent = components[ComponentDataIdEnum.SBM_CREDIT_CARD_REJECTED];

    if (!approvalInProgressComponent && !rejectedComponent) {
      return;
    }

    await customer.load('customerSbmLeadDetails');
    const sbmVisaMigrationStatuses = [
      CredilioGildSubStatusEnum.VISA_MIGRATION_STARTED,
      CredilioGildSubStatusEnum.VISA_CARD_BLOCKED,
      CredilioGildSubStatusEnum.VISA_CARD_CLOSED,
      CredilioGildSubStatusEnum.RUPAY_CARD_SETUP,
    ];

    if (sbmVisaMigrationStatuses.includes(customer?.customerSbmLeadDetails?.subStatus as CredilioGildSubStatusEnum)) {
      if (approvalInProgressComponent?.values?.description) {
        approvalInProgressComponent.values.description =
          'It usually takes up to 1 hour after accepting terms of migration.';
      }
    }

    const [dcbNovioStatus, iobNovioStatus] = await Promise.all([
      CustomerScreenViewService.getDcbNovioStatus(customer),
      CustomerScreenViewService.getIobNovioStatus(customer),
    ]);

    const lenderStatusEntries: { lender: LenderEnum; status: CustomerNovioCardStatus; heading: string }[] = [
      { lender: LenderEnum.DCB_NOVIO, status: dcbNovioStatus, heading: 'DCB novio Credit Card' },
      { lender: LenderEnum.IOB_NOVIO, status: iobNovioStatus, heading: 'IOB novio Credit Card' },
    ];

    const approvalLender = lenderStatusEntries.find(
      (entry) => entry.status === CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS,
    );

    if (approvalInProgressComponent?.values?.heading && approvalLender) {
      approvalInProgressComponent.values.heading = approvalLender.heading;
    }

    const rejectedLender = lenderStatusEntries.find((entry) => entry.status === CustomerNovioCardStatus.REJECTED);
    if (rejectedComponent?.values?.heading && rejectedLender && !approvalLender) {
      rejectedComponent.values.heading = rejectedLender.heading;
    }
  }

  private updateNotEligibleCardInfo(currentComponent: ComponentData, customer: Customer): ComponentData {
    currentComponent.values.customerName = customer?.fullName;
    let notEligibleCardAction = currentComponent.values.action;
    if (notEligibleCardAction) {
      let updatedAction = {
        screen: notEligibleCardAction.screen,
        title: notEligibleCardAction.title,
      };
      if (customer.customerSbmLeadDetails) {
        updatedAction = {
          screen: SbmScreenResolver.getLandingScreen(customer),
          title: 'Continue my Application',
        };
      }
      notEligibleCardAction = Object.assign({}, notEligibleCardAction, updatedAction);
    }
    currentComponent.values.action = notEligibleCardAction;
    return currentComponent;
  }

  private async updateSBMPaybillInfo(
    currentComponent: ComponentData,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await CustomerSpenseService.getScreenAndActionForSbmBanner({
      sbmLeadDetails: customer.customerSbmLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = SbmCardButtonActionEnum.PAY_BILL;
    let cardAction = SbmCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...cardAction,
        ...action,
        mode: SpenseModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };
    return currentComponent;
  }

  private async updateDCBPaybillInfo(
    currentComponent: ComponentData,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await DcbSpenseService.getScreenAndActionForDcbBanner({
      dcbLeadDetails: customer.customerDcbLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = DcbCardButtonActionEnum.PAY_BILL;

    let cardAction = DcbCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...cardAction,
        ...action,
        mode: SpenseModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };
    return currentComponent;
  }

  private async updateIobPaybillInfo(
    currentComponent: ComponentData,
    iobLeadDetails: IobCustomerDetail,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await IobSimBindingService.getScreenAndActionForIobBanner({
      iobLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = IobCardButtonActionEnum.PAY_BILL;

    let cardAction = IobCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...cardAction,
        ...action,
        mode: IobModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };
    return currentComponent;
  }

  private async updateDarkSBMCardInfo(
    currentComponent: ComponentData,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await CustomerSpenseService.getScreenAndActionForSbmBanner({
      sbmLeadDetails: customer.customerSbmLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = SbmCardButtonActionEnum.MANAGE_CARD;
    let cardAction = SbmCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...action,
        mode: SpenseModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };

    currentComponent.values.customerName = customer?.fullName;
    currentComponent.values.cardNumber = currentComponent.values?.cardNumber?.replace(
      '#parameter#',
      String(customer.customerSbmSummary?.cardLastFourDigits ?? '****'),
    );

    if (customer.customerSbmSummary?.paymentOverdue) {
      currentComponent.values.tag = {
        text: 'Overdue',
        fontColor: '#EE4D37',
      };
    }

    if (customer.customerSbmSummary?.cardClosed) {
      currentComponent.values.action = {};
      currentComponent.values.tag = {
        text: 'Card Closed',
        fontColor: '#4B4B4B',
      };
    }

    return currentComponent;
  }

  private async updateDarkDCBCardInfo(
    currentComponent: ComponentData,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await DcbSpenseService.getScreenAndActionForDcbBanner({
      dcbLeadDetails: customer.customerDcbLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = DcbCardButtonActionEnum.MANAGE_CARD;
    let cardAction = DcbCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...action,
        mode: SpenseModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };

    const customerDcbSummary = customer.customerDcbSummary;

    const cardBinNumber =
      DcbCardBinMapping[customer.customerDcbLeadDetails?.creditCardVariant as keyof typeof DcbCardBinMapping];

    currentComponent.values.customerName = customer?.fullName;
    currentComponent.values.cardNumber = currentComponent.values?.cardNumber
      ?.replace('#parameter#', String(customerDcbSummary?.cardLastFourDigits ?? '****'))
      ?.replace('#bin#', cardBinNumber ?? '**** ****');

    if (customerDcbSummary?.paymentOverdue) {
      currentComponent.values.tag = {
        text: 'Overdue',
        fontColor: '#EE4D37',
      };
    }

    if (customerDcbSummary?.cardClosed) {
      currentComponent.values.action = {};
      currentComponent.values.tag = {
        text: 'Card Closed',
        fontColor: '#4B4B4B',
      };
    }

    return currentComponent;
  }

  private async updateIobCardInfo(
    currentComponent: ComponentData,
    iobLeadDetails: IobCustomerDetail,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await IobSimBindingService.getScreenAndActionForIobBanner({
      iobLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = IobCardButtonActionEnum.MANAGE_CARD;
    let cardAction = IobCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...action,
        mode: IobModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };

    const cardBinNumber = IobCardBinMapping[iobLeadDetails?.creditCardVariant as keyof typeof IobCardBinMapping];

    currentComponent.values.customerName = iobLeadDetails?.fullName;
    currentComponent.values.cardNumber = currentComponent.values?.cardNumber?.replace(
      '#bin#',
      cardBinNumber ?? '**** ****',
    );

    if (iobLeadDetails?.cardClosed) {
      currentComponent.values.action = {};
      currentComponent.values.tag = {
        text: 'Card Closed',
        fontColor: '#4B4B4B',
      };
    }

    return currentComponent;
  }

  private updateYesBankDarkCardInfo(components: Record<ComponentDataIdEnum, ComponentData>, customer: Customer): void {
    const yesCreditCardComponent = components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS];
    const masterCardComponent = components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_MASTER];
    const rupayCardComponent = components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_RUPAY];
    const yesBankLeadDetails = customer.customerYesBankLeadDetails;

    if (!yesCreditCardComponent && !masterCardComponent && !rupayCardComponent) {
      return;
    }

    if (!yesBankLeadDetails) {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS);
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_MASTER);
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_RUPAY);
      return;
    }

    const isYesAceVariant =
      !yesBankLeadDetails.creditCardVariant ||
      yesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_ACE;
    const isYesDualVariant = yesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_DUAL;

    const shouldRenderClassicCard = isYesAceVariant;
    const shouldRenderMasterCard = isYesDualVariant;
    const shouldRenderRupayCard = isYesDualVariant;

    if (yesCreditCardComponent && shouldRenderClassicCard) {
      yesCreditCardComponent.values.customerName = customer.fullName;
      yesCreditCardComponent.values.cardType = YesBankCardTypeEnum.ACE_CARD;
      yesCreditCardComponent.values.productCode = this.getYesBankProductCodeByCardType(YesBankCardTypeEnum.ACE_CARD);
      if (!yesCreditCardComponent.values.action) {
        yesCreditCardComponent.values.action = {};
      }
      yesCreditCardComponent.values.action = Object.assign({}, yesCreditCardComponent.values.action, {
        cardType: YesBankCardTypeEnum.ACE_CARD,
      });
      components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS] = yesCreditCardComponent;
    } else {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS);
    }

    if (masterCardComponent && shouldRenderMasterCard) {
      masterCardComponent.values.customerName = customer.fullName;
      masterCardComponent.values.cardType = YesBankCardTypeEnum.MASTER_CARD;
      masterCardComponent.values.productCode = this.getYesBankProductCodeByCardType(YesBankCardTypeEnum.MASTER_CARD);
      if (!masterCardComponent.values.action) {
        masterCardComponent.values.action = {};
      }
      masterCardComponent.values.action = Object.assign({}, masterCardComponent.values.action, {
        cardType: YesBankCardTypeEnum.MASTER_CARD,
      });
      components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_MASTER] = masterCardComponent;
    } else {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_MASTER);
    }

    if (rupayCardComponent && shouldRenderRupayCard) {
      rupayCardComponent.values.customerName = customer.fullName;
      rupayCardComponent.values.cardType = YesBankCardTypeEnum.RUPAY_CARD;
      rupayCardComponent.values.productCode = this.getYesBankProductCodeByCardType(YesBankCardTypeEnum.RUPAY_CARD);
      if (!rupayCardComponent.values.action) {
        rupayCardComponent.values.action = {};
      }
      rupayCardComponent.values.action = Object.assign({}, rupayCardComponent.values.action, {
        cardType: YesBankCardTypeEnum.RUPAY_CARD,
      });
      components[ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_RUPAY] = rupayCardComponent;
    } else {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_RUPAY);
    }
  }

  private async updateSbmCreditLimitUpgradeInfo(
    currentComponent: ComponentData,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await CustomerSpenseService.getScreenAndActionForSbmBanner({
      sbmLeadDetails: customer.customerSbmLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = SbmCardButtonActionEnum.UPGRADE_LIMIT;
    let cardAction = SbmCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...cardAction,
        ...action,
        mode: SpenseModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };
    return currentComponent;
  }

  private async updateDcbCreditLimitUpgradeInfo(
    currentComponent: ComponentData,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await DcbSpenseService.getScreenAndActionForDcbBanner({
      dcbLeadDetails: customer.customerDcbLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = DcbCardButtonActionEnum.UPGRADE_LIMIT;

    let cardAction = DcbCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...cardAction,
        ...action,
        mode: SpenseModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };
    return currentComponent;
  }

  private async updateIobCreditLimitUpgradeInfo(
    currentComponent: ComponentData,
    iobLeadDetails: IobCustomerDetail,
    simBindingSignature: string,
  ): Promise<ComponentData> {
    const screenAndAction = await IobSimBindingService.getScreenAndActionForIobBanner({
      iobLeadDetails,
      simBindingSignature,
    });

    const action: Record<string, string | undefined> = {
      target: screenAndAction.target,
      screen: screenAndAction.targetScreen,
    };

    const actionType = IobCardButtonActionEnum.UPGRADE_LIMIT;

    let cardAction = IobCardButtonActionMapping[actionType];

    if (screenAndAction.simBindingRequired) {
      cardAction = {
        ...cardAction,
        ...action,
        mode: IobModuleEnum.DASHBOARD,
      };
    }
    currentComponent.values.action = {
      ...action,
      ...cardAction,
    };
    return currentComponent;
  }

  public async updateProfileInfo(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const homePageUserInfoComponent =
      components[ComponentDataIdEnum.PROFILE_USER_INFO] ??
      components[ComponentDataIdEnum.PROFILE_USER_INFO_CARD_ISSUED] ??
      components[ComponentDataIdEnum.NOT_ELIGIBLE_PROFILE_USER_INFO];

    const myProfileUserInfo = components[ComponentDataIdEnum.MY_PROFILE_USER_INFO];

    if (homePageUserInfoComponent) {
      const heading = homePageUserInfoComponent.values.title as string;
      homePageUserInfoComponent.values.title = heading.replace('#parameter#', customer?.firstName ?? '');
      components[homePageUserInfoComponent.id] = homePageUserInfoComponent;
    } else if (myProfileUserInfo) {
      const description = myProfileUserInfo.values.description as string;
      const mobile = myProfileUserInfo.values.customerMobile as string;
      const formattedDate = DateTime.fromISO(String(customer.createdAt)).toFormat('MMM yy');
      const finalDateWithApostrophe = formattedDate.replace(' ', " '");

      myProfileUserInfo.values.description = description.replace('#parameter#', finalDateWithApostrophe);
      myProfileUserInfo.values.title = customer?.fullName ?? '';
      myProfileUserInfo.values.customerMobile = mobile.replace('#parameter#', String(customer?.mobile?.mobile ?? ''));
      components[myProfileUserInfo.id] = myProfileUserInfo;
    }
  }

  public async updateQrDetails(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    appVersion?: string,
  ): Promise<void> {
    const qrData = components[ComponentDataIdEnum.QR_DATA] as ComponentData;
    if (!qrData) {
      return;
    }
    if (Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.REFER_AND_EARN_ROLLOUT_APP_VERSION)) {
      qrData.values.icon = 'https://cdn.novio.in/static/images/my-profile_qrcode-scan-1774863705.svg';
    }
    const vpa = customer?.oliveUpiVpa;
    if (!vpa) {
      this.removeComponentDataById(components, ComponentDataIdEnum.QR_DATA);
      return;
    }

    const customerName = customer.fullName;
    if (qrData.values?.vpa && qrData.values?.vpaURI) {
      qrData.values.fullName = customerName;
      qrData.values.vpa = vpa;
      qrData.values.vpaURI = `upi://pay?pa=${vpa}&pn=${customerName}&cu=INR`;
    }
    components[ComponentDataIdEnum.QR_DATA] = qrData;
  }

  public async updateAboutDetails(
    components: Record<ComponentDataIdEnum, ComponentData>,
    appVersion?: string,
  ): Promise<void> {
    const aboutUsData = components[ComponentDataIdEnum.MY_PROFILE_ABOUT_US] as ComponentData;
    if (!aboutUsData) {
      return;
    }
    if (Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.REFER_AND_EARN_ROLLOUT_APP_VERSION)) {
      aboutUsData.values.icon = 'https://cdn.novio.in/static/images/my-profile-1774863705.svg';
    }
    components[ComponentDataIdEnum.MY_PROFILE_ABOUT_US] = aboutUsData;
  }

  public async updateScanQR(components: Record<ComponentDataIdEnum, ComponentData>, customer: Customer): Promise<void> {
    const scanQr = components[ComponentDataIdEnum.SCAN_QR] as ComponentData;
    if (!scanQr) {
      return;
    }

    const eligibleForUpi = await CustomerService.eligibleForUpi(customer);
    if (!eligibleForUpi) {
      this.removeComponentDataById(components, ComponentDataIdEnum.SCAN_QR);
      return;
    }
  }

  public async updateAddRuPayCard(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const addRuPayCard = components[ComponentDataIdEnum.MY_PROFILE_ADD_RUPAY_CARD] as ComponentData;
    if (!addRuPayCard) {
      return;
    }
    const eligibleForUpi = await CustomerService.eligibleForUpi(customer);
    if (!eligibleForUpi) {
      this.removeComponentDataById(components, ComponentDataIdEnum.MY_PROFILE_ADD_RUPAY_CARD);
      return;
    }
  }

  public async updateCreditLimitUpgradeInfo(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<void> {
    const sbmCreditLimitUpgrade = components[ComponentDataIdEnum.CREDIT_LIMIT_UPGRADE] as ComponentData;
    if (sbmCreditLimitUpgrade) {
      const updateComponent = await this.updateSbmCreditLimitUpgradeInfo(
        sbmCreditLimitUpgrade,
        customer,
        simBindingSignature,
      );
      components[ComponentDataIdEnum.CREDIT_LIMIT_UPGRADE] = updateComponent;
    }

    const dcbCreditLimitUpgrade = components[ComponentDataIdEnum.DCB_CREDIT_LIMIT_UPGRADE] as ComponentData;
    if (dcbCreditLimitUpgrade) {
      const updateComponent = await this.updateDcbCreditLimitUpgradeInfo(
        dcbCreditLimitUpgrade,
        customer,
        simBindingSignature,
      );
      components[ComponentDataIdEnum.DCB_CREDIT_LIMIT_UPGRADE] = updateComponent;
    }

    const iobCreditLimitUpgrade = components[ComponentDataIdEnum.IOB_CREDIT_LIMIT_UPGRADE] as ComponentData;
    const iobLeadDetails = await IobCustomerDetail.findOneBy({ customerId: customer.id });
    if (iobCreditLimitUpgrade && iobLeadDetails) {
      const updateComponent = await this.updateIobCreditLimitUpgradeInfo(
        iobCreditLimitUpgrade,
        iobLeadDetails,
        simBindingSignature,
      );
      components[ComponentDataIdEnum.IOB_CREDIT_LIMIT_UPGRADE] = updateComponent;
    }
  }

  public async updateReferEarnBannerForYes(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    theme: AppThemeEnum,
  ): Promise<void> {
    const referEarnNovioCard = components[ComponentDataIdEnum.REFER_EARN_NOVIO_CARD] as ComponentData;
    if (
      referEarnNovioCard &&
      customer.meta?.isEligibleForYesNovio &&
      customer?.customerYesBankLeadDetails?.status !== YesCustomerStatusEnum.REJECTED &&
      theme === AppThemeEnum.LIGHT
    ) {
      referEarnNovioCard.values.image = 'https://cdn.credilio.in/banner/refer-earn-homepage-banner-180926-zbtfk.png';
    }
  }

  public async updateRewardsBrandSection(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    appVersion?: string,
    viewComponents?: ScreenViewType[],
  ): Promise<void> {
    const rewardCategories = components[ComponentDataIdEnum.REWARD_CATEGORIES];
    if (!rewardCategories) {
      return;
    }

    const shouldUseVoucherMasterV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);

    if (shouldUseVoucherMasterV2) {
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
    }

    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    const pricingTier = shouldUseVoucherMasterV2
      ? VoucherPricingService.getCustomerPricingTier({
          customerSbmLeadDetails: customer.customerSbmLeadDetails,
          customerDcbLeadDetails: customer.customerDcbLeadDetails,
          customerYesBankLeadDetails: customer.customerYesBankLeadDetails,
          customerSbmSummary: customer.customerSbmSummary,
          customerDcbSummary: customer.customerDcbSummary,
          customerIobLeadDetails: iobCustomerDetail
            ? { isCardIssued: iobCustomerDetail.cardIssued, fdAmount: iobCustomerDetail.meta?.fdAmount }
            : null,
        })
      : VoucherPricingTierEnum.NON_CARDED;

    const { coins, promoCoins } = await CustomerWalletService.getCustomerRewardsSummary(customer.id, true);
    const customerBalance = coins + promoCoins;
    const effectivePricingTier = pricingTier;

    const availableVoucherCategories = shouldUseVoucherMasterV2
      ? await this.getAvailableVoucherCategoriesV2(effectivePricingTier, customerBalance)
      : await VoucherMaster.query()
          .select([VoucherMaster.columnName('category'), Database.raw('MIN(coins) as coins')])
          .where('isActive', true)
          .groupBy(VoucherMaster.columnName('category'));

    const staticVoucherCategory = [RewardsCategoryFilterEnum.ALL];
    const categories = availableVoucherCategories.map((voucher) => {
      if (
        !staticVoucherCategory.includes(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS) &&
        voucher.coins <= customerBalance
      ) {
        staticVoucherCategory.push(RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS);
      }
      return voucher.category;
    });

    const categoriesList = RewardsCategoryFilterMap.filter((filter) =>
      [...staticVoucherCategory, ...categories].includes(filter.value),
    );

    const [allEligibleVouchers, maxVoucherSaving] = await Promise.all([
      shouldUseVoucherMasterV2
        ? RewardsService.getAllV2({
            customerBalance,
            pricingTier: effectivePricingTier,
            categories: categoriesList.map((category) => category.value),
          })
        : RewardsService.getAll({
            customerBalance,
            categories: categoriesList.map((category) => category.value),
          }),
      shouldUseVoucherMasterV2
        ? this.getMaxVoucherSavingV2(effectivePricingTier, customerBalance)
        : VoucherMaster.query()
            .select(VoucherMaster.columnName('savings'))
            .where(VoucherMaster.columnName('isActive'), true)
            .orderBy(VoucherMaster.columnName('savings'), 'desc')
            .first(),
    ]);

    const maxSavingsPercentage = maxVoucherSaving?.savings ?? 0;
    const formattedVouchers = RewardsService.formatVouchersForAppVersion(allEligibleVouchers, appVersion);

    let vouchersCount = 0;
    const MAX_VOUCHERS_PER_CATEGORY = 4;
    const vouchersWithCategories: {
      category: { name: string; value: string };
      vouchers: (VoucherMasterResponseType & { action: Record<string, unknown> })[];
    }[] = categoriesList.map((category) => {
      const isAll = category.value === RewardsCategoryFilterEnum.ALL;
      const isEligibleByCoins = category.value === RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS;

      const predicate = isEligibleByCoins
        ? (voucher: VoucherMasterResponseType): boolean => voucher.coins <= customerBalance
        : (voucher: VoucherMasterResponseType): boolean => String(voucher.category) === String(category.value);

      const action = {
        screen: CustomerScreenEnum.REWARDS_VOUCHER_PRE_PAYMENT_DETAIL_SCREEN,
        target: TargetEnum.INAPP,
        event: {
          eventName: 'button_clicked',
          analyticsTools: ['MIX_PANEL', 'CLEVER_TAP'],
          eventProperties: {
            buttonName: 'Redeem',
          },
        },
      };

      const vouchers = isAll
        ? this.collectFirstNWithAction(formattedVouchers, () => true, MAX_VOUCHERS_PER_CATEGORY, action)
        : this.collectFirstNWithAction(allEligibleVouchers, predicate, MAX_VOUCHERS_PER_CATEGORY, action);

      vouchersCount += vouchers.length;

      return {
        category,
        vouchers,
      };
    });

    rewardCategories.values.categories = vouchersWithCategories;
    const brandRewardsTitleTemplate =
      typeof rewardCategories.values?.title === 'string' ? rewardCategories.values.title : undefined;
    this.updateBrandRewardsSectionTitle(viewComponents, maxSavingsPercentage, brandRewardsTitleTemplate);

    if (vouchersCount === 0) {
      this.removeComponentDataById(components, ComponentDataIdEnum.REWARD_CATEGORIES);
    }
  }

  public updateBrandRewardsSectionTitle(
    viewComponents: ScreenViewType[] = [],
    maxSavingsPercentage = 0,
    titleTemplate?: string,
  ): void {
    const formattedMaxSavings = Number.isInteger(maxSavingsPercentage)
      ? `${maxSavingsPercentage}`
      : `${maxSavingsPercentage.toFixed(2).replace(/\.00$/, '')}`;

    const replacedValue = `${formattedMaxSavings}%`;
    viewComponents.forEach((component) => {
      if (
        component.componentType !== ComponentTypeEnum.BRAND_REWARDS_SECTION &&
        component.componentType !== ComponentTypeEnum.DARK_REWARD_OFFERS &&
        component.componentType !== ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL
      ) {
        return;
      }

      const currentTitle = component.data?.title ?? titleTemplate;
      if (currentTitle) {
        component.data = {
          ...component.data,
          title: currentTitle.replace('#parameter#', replacedValue),
        };
      }

      if (
        component.componentType === ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL &&
        Array.isArray(component.data?.titleHighlightedWords)
      ) {
        component.data = {
          ...component.data,
          titleHighlightedWords: component.data?.titleHighlightedWords?.map((word) => ({
            ...word,
            text: word?.text?.replace('#parameter#', replacedValue),
          })),
        };
      }
    });
  }

  private async getAvailableVoucherCategoriesV2(
    pricingTier: VoucherPricingTierEnum,
    customerBalance: number,
  ): Promise<{ category: string; coins: number }[]> {
    const nonCardedCoins = `COALESCE(${VoucherMasterV2.queryColumn('coinsNonCarded')}, 0)`;
    const nonCardedActive = `${VoucherMasterV2.queryColumn('isActiveNonCarded')} = true`;

    if (pricingTier === VoucherPricingTierEnum.NON_CARDED) {
      return VoucherMasterV2.query()
        .select([VoucherMasterV2.columnName('category'), Database.raw(`MIN(${nonCardedCoins}) as coins`)])
        .where(VoucherMasterV2.columnName('isActive'), true)
        .whereRaw(nonCardedActive)
        .groupBy(VoucherMasterV2.columnName('category'))
        .pojo<{ category: string; coins: number }>();
    }

    const coinsColumn = `COALESCE(${VoucherMasterV2.queryColumn(`coins${pricingTier}`)}, 0)`;
    const tierActive = `${VoucherMasterV2.queryColumn(`isActive${pricingTier}`)} = true`;
    const requestedTierApplicable = `${tierActive} AND ${coinsColumn} <= ${customerBalance}`;
    const resolvedCoinsExpression = `CASE WHEN ${requestedTierApplicable} THEN ${coinsColumn} ELSE 0 END`;

    return VoucherMasterV2.query()
      .select([VoucherMasterV2.columnName('category'), Database.raw(`MIN(${resolvedCoinsExpression}) as coins`)])
      .where(VoucherMasterV2.columnName('isActive'), true)
      .whereRaw(`(${requestedTierApplicable}) OR ${nonCardedActive}`)
      .groupBy(VoucherMasterV2.columnName('category'))
      .pojo<{ category: string; coins: number }>();
  }

  private async getMaxVoucherSavingV2(
    pricingTier: VoucherPricingTierEnum,
    customerBalance: number,
  ): Promise<{ savings: number } | null> {
    const nonCardedSavings = VoucherMasterV2.queryColumn('savingNonCarded');
    const nonCardedActive = `${VoucherMasterV2.queryColumn('isActiveNonCarded')} = true`;

    if (pricingTier === VoucherPricingTierEnum.NON_CARDED) {
      //for non-carded customer now considering as 10k customer
      return VoucherMasterV2.query()
        .select(Database.raw(`MAX(${VoucherMasterV2.queryColumn('saving10K')}) as savings`))
        .where(VoucherMasterV2.columnName('isActive'), true)
        .pojo<{ savings: number }>()
        .first();
    }

    const savingsColumn = VoucherMasterV2.queryColumn(`saving${pricingTier}`);
    const coinsColumn = `COALESCE(${VoucherMasterV2.queryColumn(`coins${pricingTier}`)}, 0)`;
    const tierActive = `${VoucherMasterV2.queryColumn(`isActive${pricingTier}`)} = true`;
    const requestedTierApplicable = `${tierActive} AND ${coinsColumn} <= ${customerBalance}`;
    const resolvedSavingsExpression = `CASE WHEN ${requestedTierApplicable} THEN ${savingsColumn} ELSE ${nonCardedSavings} END`;

    return VoucherMasterV2.query()
      .select(Database.raw(`MAX(${resolvedSavingsExpression}) as savings`))
      .where(VoucherMasterV2.columnName('isActive'), true)
      .whereRaw(`(${requestedTierApplicable}) OR ${nonCardedActive}`)
      .pojo<{ savings: number }>()
      .first();
  }

  private collectFirstNWithAction(
    list: VoucherMasterResponseType[],
    predicate: (item: VoucherMasterResponseType) => boolean,
    limit: number,
    action: Record<string, unknown>,
  ): (VoucherMasterResponseType & { action: Record<string, unknown> })[] {
    const result: (VoucherMasterResponseType & { action: Record<string, unknown> })[] = [];
    for (const item of list) {
      if (predicate(item)) {
        result.push({ ...item, action });
        if (result.length === limit) {
          break;
        }
      }
    }
    return result;
  }

  public async updateSbmCardSetupComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<void> {
    const sbmNovioCardSetup = components[ComponentDataIdEnum.SBM_NOVIO_CARD_SETUP] as ComponentData;
    if (sbmNovioCardSetup) {
      let screenAndAction = await CustomerSpenseService.getScreenAndActionForSbmBanner({
        sbmLeadDetails: customer.customerSbmLeadDetails,
        simBindingSignature,
      });

      if (!screenAndAction?.targetScreen || screenAndAction?.targetScreen === CustomerScreenEnum.MPIN_SCREEN) {
        screenAndAction = {
          target: OfferBannerTargetEnum.INAPP,
          targetScreen: SbmScreenResolver.getLandingScreen(customer),
        };
      }

      if (sbmNovioCardSetup.values.action) {
        sbmNovioCardSetup.values.action = Object.assign({}, sbmNovioCardSetup.values.action, {
          screen: screenAndAction.targetScreen,
          target: screenAndAction.target,
        });
      }
    }
  }

  public async updateDcbCardSetupComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<void> {
    const dcbNovioCardSetup = components[ComponentDataIdEnum.DCB_NOVIO_CARD_SETUP] as ComponentData;
    if (dcbNovioCardSetup) {
      let screenAndAction = await DcbSpenseService.getScreenAndActionForDcbBanner({
        dcbLeadDetails: customer.customerDcbLeadDetails,
        simBindingSignature,
      });

      if (!screenAndAction?.targetScreen || screenAndAction?.targetScreen === CustomerScreenEnum.MPIN_SCREEN) {
        screenAndAction = {
          target: OfferBannerTargetEnum.INAPP,
          targetScreen: CustomerScreenEnum.DCB_SDK_LANDING_MODULE,
        };
      }

      if (
        customer.customerDcbLeadDetails?.creditCardVariant === SecuredCreditCardVariantEnum.DCB_PLATINUM &&
        dcbNovioCardSetup.values?.image
      ) {
        dcbNovioCardSetup.values.image = 'https://cdn.novio.in/static/images/dcb-novio-platinum-30012026.png';
      }

      if (dcbNovioCardSetup.values.action) {
        dcbNovioCardSetup.values.action = Object.assign({}, dcbNovioCardSetup.values.action, {
          screen: screenAndAction.targetScreen,
          target: screenAndAction.target,
        });
      }
    }
  }

  public async updateIobCardSetupComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    simBindingSignature: string,
  ): Promise<void> {
    const iobNovioCardSetup = components[ComponentDataIdEnum.IOB_NOVIO_CARD_SETUP] as ComponentData;
    if (iobNovioCardSetup) {
      const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });
      if (!iobCustomerDetail) {
        return;
      }

      let screenAndAction = await IobSimBindingService.getScreenAndActionForIobBanner({
        iobLeadDetails: iobCustomerDetail,
        simBindingSignature,
      });

      if (!screenAndAction?.targetScreen || screenAndAction?.targetScreen === CustomerScreenEnum.MPIN_SCREEN) {
        screenAndAction = {
          target: OfferBannerTargetEnum.INAPP,
          targetScreen: CustomerScreenEnum.IOB_SDK_LANDING_MODULE,
        };
      }

      if (iobNovioCardSetup.values.action) {
        iobNovioCardSetup.values.action = Object.assign({}, iobNovioCardSetup.values.action, {
          screen: screenAndAction.targetScreen,
          target: screenAndAction.target,
        });
      }
    }
  }

  public async updateYesCardSetupComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const yesCardSetup = components[ComponentDataIdEnum.YES_NOVIO_CARD_SETUP] as ComponentData;
    const yesRupayCardSetup = components[ComponentDataIdEnum.YES_NOVIO_RUPAY_CARD_SETUP] as ComponentData;
    const yesMasterCardSetup = components[ComponentDataIdEnum.YES_NOVIO_MASTER_CARD_SETUP] as ComponentData;
    const yesBankLeadDetails = customer.customerYesBankLeadDetails;

    if (!yesBankLeadDetails?.isCardIssued) {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_NOVIO_CARD_SETUP);
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_NOVIO_RUPAY_CARD_SETUP);
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_NOVIO_MASTER_CARD_SETUP);
      return;
    }

    const isYesAceVariant =
      !yesBankLeadDetails.creditCardVariant ||
      yesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_ACE;
    const isYesDualVariant = yesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_DUAL;

    if (isYesAceVariant && !yesBankLeadDetails.isCardActivated && yesCardSetup?.values.action) {
      yesCardSetup.values.action = Object.assign({}, yesCardSetup.values.action, {
        screen: CustomerScreenEnum.YES_BANK_DECISION_SCREEN,
        target: OfferBannerTargetEnum.INAPP,
      });
      yesCardSetup.values.cardType = YesBankCardTypeEnum.ACE_CARD;
      yesCardSetup.values.productCode = this.getYesBankProductCodeByCardType(YesBankCardTypeEnum.ACE_CARD);
      components[ComponentDataIdEnum.YES_NOVIO_CARD_SETUP] = yesCardSetup;
    } else {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_NOVIO_CARD_SETUP);
    }

    if (
      isYesDualVariant &&
      yesBankLeadDetails.isCardActivated &&
      !yesBankLeadDetails.isRupayCardActivated &&
      yesRupayCardSetup?.values.action
    ) {
      yesRupayCardSetup.values.action = Object.assign({}, yesRupayCardSetup.values.action, {
        screen: CustomerScreenEnum.YES_BANK_DECISION_SCREEN,
        target: OfferBannerTargetEnum.INAPP,
      });
      yesRupayCardSetup.values.cardType = YesBankCardTypeEnum.RUPAY_CARD;
      yesRupayCardSetup.values.productCode = this.getYesBankProductCodeByCardType(YesBankCardTypeEnum.RUPAY_CARD);
      components[ComponentDataIdEnum.YES_NOVIO_RUPAY_CARD_SETUP] = yesRupayCardSetup;
    } else {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_NOVIO_RUPAY_CARD_SETUP);
    }

    if (isYesDualVariant && !yesBankLeadDetails.isCardActivated && yesMasterCardSetup?.values.action) {
      yesMasterCardSetup.values.action = Object.assign({}, yesMasterCardSetup.values.action, {
        screen: CustomerScreenEnum.YES_BANK_DECISION_SCREEN,
        target: OfferBannerTargetEnum.INAPP,
      });
      yesMasterCardSetup.values.cardType = YesBankCardTypeEnum.MASTER_CARD;
      yesMasterCardSetup.values.productCode = this.getYesBankProductCodeByCardType(YesBankCardTypeEnum.MASTER_CARD);
      components[ComponentDataIdEnum.YES_NOVIO_MASTER_CARD_SETUP] = yesMasterCardSetup;
    } else {
      this.removeComponentDataById(components, ComponentDataIdEnum.YES_NOVIO_MASTER_CARD_SETUP);
    }
  }

  private getYesBankProductCodeByCardType(cardType: YesBankCardTypeEnum): string {
    if (cardType === YesBankCardTypeEnum.ACE_CARD) {
      return Env.get('YES_BANK_PRODUCT_CODE');
    }

    if (cardType === YesBankCardTypeEnum.MASTER_CARD) {
      return Env.get('YES_BANK_MASTERCARD_PRODUCT_CODE');
    }

    if (cardType === YesBankCardTypeEnum.RUPAY_CARD) {
      return Env.get('YES_BANK_RUPAY_CARD_PRODUCT_CODE');
    }

    return Env.get('YES_BANK_PRODUCT_CODE');
  }

  private shouldShowYesCardSetup(customer: Customer): boolean {
    const yesBankLeadDetails = customer.customerYesBankLeadDetails;
    if (!yesBankLeadDetails?.isCardIssued) {
      return false;
    }

    if (
      !yesBankLeadDetails.creditCardVariant ||
      yesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_ACE
    ) {
      return !yesBankLeadDetails.isCardActivated;
    }

    if (yesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_DUAL) {
      return !yesBankLeadDetails.isRupayCardActivated || !yesBankLeadDetails.isCardActivated;
    }

    return false;
  }

  // BookingTransaction now lives in reward-service — cache-miss fallback
  // bridges there instead of the local model call, which silently returned 0
  // for every customer post-migration. Redis caching/TTL mechanics unchanged.
  private async getCachedCompletedBookingCount(customerId: number): Promise<number> {
    const cacheKey = `customer:completed_booking_count:${customerId}`;
    try {
      const cached = await Redis.get(cacheKey);
      if (cached !== null) {
        return Number(cached);
      }
      const count = await RewardServiceReadClient.getCompletedBookingCount(customerId);
      await Redis.setex(cacheKey, 86400, String(count));
      return count;
    } catch {
      return RewardServiceReadClient.getCompletedBookingCount(customerId);
    }
  }

  private async getCardUpiRegistrationPopupState(
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
    appVersion?: string,
  ): Promise<{ shouldShow: boolean; hasActivatedUpi: boolean }> {
    if (
      appVersion &&
      !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.UPI_REGISTRATION_POPUP_ROLLOUT_APP_VERSION)
    ) {
      return { shouldShow: false, hasActivatedUpi: false };
    }

    if (customer.createdAt < DateTime.fromISO('2026-06-14')) {
      return { shouldShow: false, hasActivatedUpi: false };
    }

    const hasActivatedCard =
      (customer.customerDcbLeadDetails?.cardIssued && customer.customerDcbSummary?.virtualCardActivated) ||
      (customer.customerSbmLeadDetails?.cardIssued && customer.customerSbmSummary?.virtualCardActivated) ||
      (iobCustomerDetail?.cardIssued && iobCustomerDetail?.virtualCardActivated) ||
      (customer.customerYesBankLeadDetails?.isCardIssued && customer.customerYesBankLeadDetails.isRupayCardActivated);

    if (!hasActivatedCard) {
      return { shouldShow: false, hasActivatedUpi: false };
    }

    const hasActivatedUpi = customer.isUpiActive;

    if (customer.isNovioCreditCardOnUpi && hasActivatedUpi) {
      return { shouldShow: false, hasActivatedUpi };
    }

    const lastShownAt = customer.meta?.cardUpiRegistrationPopupShownAt;
    if (lastShownAt) {
      const lastShownDate = DateTime.fromISO(lastShownAt);
      if (lastShownDate.isValid && lastShownDate.plus({ hours: 48 }) > DateTime.now()) {
        return { shouldShow: false, hasActivatedUpi };
      }
    }

    const meta = Object.assign({}, customer.meta, {
      cardUpiRegistrationPopupShownAt: DateTime.now().toISO(),
      cardUpiRegistrationPopupShownCount: (customer.meta?.cardUpiRegistrationPopupShownCount ?? 0) + 1,
    });
    await Customer.validateUpdate(customer.id, { meta });
    customer.meta = meta;

    return { shouldShow: true, hasActivatedUpi };
  }

  public async updateCardUpiRegistrationPopupTitle(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const component = components[ComponentDataIdEnum.CARD_UPI_REGISTRATION_POPUP];
    if (!component?.values?.action) {
      return;
    }

    const hasDcbCard = customer.customerDcbLeadDetails?.cardIssued && customer.customerDcbSummary?.virtualCardActivated;
    const hasSbmCard = customer.customerSbmLeadDetails?.cardIssued && customer.customerSbmSummary?.virtualCardActivated;
    const hasIobCard =
      customer.customerIobNovioLeadDetails?.cardIssued && customer.customerIobNovioLeadDetails?.virtualCardActivated;
    const hasYesCard =
      customer.customerYesBankLeadDetails?.isCardIssued && customer.customerYesBankLeadDetails.isRupayCardActivated;

    const lender = hasDcbCard
      ? NovioLenderEnum.DCB
      : hasSbmCard
      ? NovioLenderEnum.SBM
      : hasIobCard
      ? NovioLenderEnum.IOB
      : hasYesCard
      ? NovioLenderEnum.YES
      : undefined;

    const hasBankAccountVpa = customer.oliveUpiVpa;
    const hasUpiNotBeenActivatedOnNovioCard =
      !customer.isNovioCreditCardOnUpi && hasBankAccountVpa && customer.isUpiActive;

    component.values = {
      ...component.values,
      ...(lender ? { lender } : {}),
      action: {
        ...component.values.action,
        title: hasUpiNotBeenActivatedOnNovioCard ? 'Activate UPI on novio card' : 'Activate novio UPI',
      },
    };
  }

  public async updateOnArrivalComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    coinsInfo: CustomerRewardBalanceType,
  ): Promise<void> {
    // All OnArrival variant IDs (excluding KNOW_MORE_BUTTON as it's shared with REWARDS_BENEFITS)
    const onArrivalVariantIds = [
      ComponentDataIdEnum.ON_ARRIVAL_FIRST_TIME_USER_WITH_COINS,
      ComponentDataIdEnum.ON_ARRIVAL_RETURNING_USER_WITH_COINS,
      ComponentDataIdEnum.ON_ARRIVAL_FIRST_TIME_USER_WITHOUT_COINS,
      ComponentDataIdEnum.ON_ARRIVAL_RETURNING_USER_WITHOUT_COINS,
    ];

    // Check which variants are present in components
    const presentVariantIds = onArrivalVariantIds.filter((id) => components[id]);
    if (presentVariantIds.length === 0) {
      return;
    }

    await CustomerService.loadCustomerDetails(customer);
    // Use OnArrivalHelperService to get effective coins (carded logic)
    const { effectiveTotalCoins } = await OnArrivalHelperService.getEffectiveOnArrivalCoins(customer, coinsInfo);
    const hasCoins = effectiveTotalCoins >= MIN_COINS_THRESHOLD;

    // Count bookings with status not in [INITIATED, FAILED]
    const count = await this.getCachedCompletedBookingCount(customer.id);

    const isFirstTimeUser = count === 0;

    // Determine which component variant to keep based on user context
    let selectedComponentId: ComponentDataIdEnum;
    if (!isFirstTimeUser && hasCoins) {
      selectedComponentId = ComponentDataIdEnum.ON_ARRIVAL_RETURNING_USER_WITH_COINS;
    } else if (!isFirstTimeUser && !hasCoins) {
      selectedComponentId = ComponentDataIdEnum.ON_ARRIVAL_RETURNING_USER_WITHOUT_COINS;
    } else if (isFirstTimeUser && hasCoins) {
      selectedComponentId = ComponentDataIdEnum.ON_ARRIVAL_FIRST_TIME_USER_WITH_COINS;
    } else {
      selectedComponentId = ComponentDataIdEnum.ON_ARRIVAL_FIRST_TIME_USER_WITHOUT_COINS;
    }

    // Update webViewUrl for the selected component based on environment
    const selectedComponent = components[selectedComponentId];
    if (selectedComponent?.values) {
      selectedComponent.values = Object.assign({}, selectedComponent.values, {
        webViewUrl: Utils.getOnArrivalApiEndpointUrl(),
      }) as unknown as ComponentDataValuesType;
      components[selectedComponentId] = selectedComponent;
    }

    // Remove all variants except the selected one
    // KNOW_MORE_BUTTON will remain and show in ON_ARRIVAL_FLIGHT_BOOKING section
    presentVariantIds.forEach((id) => {
      if (id !== selectedComponentId) {
        this.removeComponentDataById(components, id);
      }
    });
  }

  public async updateRewardHeaderBanner(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    // This is only for SBM. If handling is required for any other lender, changes will need to be made here
    const componentIds = [
      ComponentDataIdEnum.REWARDS_HEADER_BANNER,
      ComponentDataIdEnum.SBM_HEADER_BANNER_INTERMEDIATE_USER,
    ];
    componentIds.forEach((id) => {
      const component = components[id];
      if (!component) {
        return;
      }
      const action = component.values?.action ?? {};
      const email = customer.customerSbmLeadDetails?.email;
      let screen = action.screen;
      if (!email) {
        screen = SbmScreenResolver.getApplyScreen(customer);
      } else {
        screen = SbmScreenResolver.getLandingScreen(customer);
      }
      if (action) {
        component.values.action = Object.assign({}, action, { screen });
      }
      components[id] = component;
    });
  }

  public async updateRewardsCoinBreakup(
    components: Record<ComponentDataIdEnum, ComponentData>,
    coinsInfo: CustomerRewardBalanceType,
    customer: Customer,
  ): Promise<void> {
    const { coins, promoCoins } = coinsInfo;
    const totalCoins = coins + promoCoins;
    const rewardBreakUpInfo = components[ComponentDataIdEnum.REWARDS_COIN_INFO] as ComponentData;
    if (rewardBreakUpInfo) {
      const latestExpiryData = await CustomerWalletService.getLatestExpiringCoinsSum(customer.id);

      let expiryText = '';
      if (latestExpiryData) {
        const startDate = DateTime.now().startOf('day');
        const dateDiff = Math.floor(
          DateTime.fromJSDate(new Date(latestExpiryData.expiryDate)).diff(startDate, 'days').days,
        );
        const replacer = dateDiff === 1 ? `${dateDiff} day` : `${dateDiff} days`;

        expiryText = dateDiff
          ? (rewardBreakUpInfo.values.expiryText?.replace('#parameter#', replacer) as string)
          : 'coins expiring today';
      }

      if (rewardBreakUpInfo.values) {
        const replacer = totalCoins ? `${totalCoins}` : 'Now';
        const action = rewardBreakUpInfo.values.action;

        if (action?.event?.eventProperties) {
          action.event = Object.assign({}, action.event, {
            eventProperties: {
              ...action.event.eventProperties,
              coinCount: totalCoins ?? 0,
            },
          });
        }
        rewardBreakUpInfo.values = Object.assign({}, rewardBreakUpInfo.values, {
          ...rewardBreakUpInfo.values,
          totalCoins,
          earnedCoins: coins,
          promotionalCoins: promoCoins,
          expiryText,
          expiryCoins: latestExpiryData?.balance ?? 0,
          title: rewardBreakUpInfo.values?.title?.replace('#parameter#', replacer),
          action,
        });

        components[ComponentDataIdEnum.REWARDS_COIN_INFO] = rewardBreakUpInfo;
      }
    }

    const novioCoinsSummary = components[ComponentDataIdEnum.NOVIO_COINS_SUMMARY] as ComponentData;
    if (novioCoinsSummary) {
      novioCoinsSummary.values = Object.assign({}, novioCoinsSummary.values, {
        totalCoins,
        earnedCoins: coins,
        promotionalCoins: promoCoins,
      });
      components[ComponentDataIdEnum.NOVIO_COINS_SUMMARY] = novioCoinsSummary;
    }
  }

  public async updateRewardsCoinExpiryAndHistory(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const coinsExpiryComponent = components[ComponentDataIdEnum.REWARDS_COIN_EXPIRY] as ComponentData;
    const coinsHistoryComponent = components[ComponentDataIdEnum.REWARDS_COIN_HISTORY] as ComponentData;
    if (!coinsExpiryComponent && !coinsHistoryComponent) {
      return;
    }

    const expiryData = await CustomerWalletService.getLatestExpiringCoinsData(customer.id, 2);
    const transactionsPagination = await RewardsService.getRewardsTransactionHistory(customer.mobile, 1, 2);
    const transactions = transactionsPagination.all();
    let shouldProcessExpiryData = true;
    let shouldProcessHistoryData = true;
    if (!expiryData.length) {
      shouldProcessExpiryData = false;
      this.removeComponentDataById(components, ComponentDataIdEnum.REWARDS_COIN_EXPIRY);
    }
    if (!transactions.length) {
      shouldProcessHistoryData = false;
      this.removeComponentDataById(components, ComponentDataIdEnum.REWARDS_COIN_HISTORY);
    }

    if (shouldProcessExpiryData && coinsExpiryComponent.values) {
      let order = 1;
      const updatedValues = expiryData
        .map((reward) => {
          const expiryDate = DateTime.fromJSDate(new Date(reward.expiryDate)).toFormat('dd LLL yy');
          const values = _.omit(coinsExpiryComponent.values, 'title');
          const event = _.cloneDeep(values.action?.event);
          if (event?.eventProperties) {
            event.eventProperties = Object.assign({}, event.eventProperties, { coinCount: reward.balance });
          }
          values.action = Object.assign({}, values.action, { event });
          return {
            ...values,
            expiryCoins: reward.balance,
            order: order++,
            expiryText: coinsExpiryComponent.values.expiryText?.replace('#parameter#', expiryDate),
          };
        })
        .filter((item) => item.expiryCoins);

      if (!updatedValues.length) {
        this.removeComponentDataById(components, ComponentDataIdEnum.REWARDS_COIN_EXPIRY);
      } else {
        coinsExpiryComponent.values = Object.assign(
          {},
          {
            ..._.omit(coinsExpiryComponent.values, ['action', 'expiryCoins', 'expiryText', 'icon']),
            data: updatedValues,
          },
        ) as unknown as ComponentDataValuesType;
        components[ComponentDataIdEnum.REWARDS_COIN_EXPIRY] = coinsExpiryComponent;
      }
    }

    if (shouldProcessHistoryData && coinsHistoryComponent.values) {
      coinsHistoryComponent.values = Object.assign(
        {},
        {
          ..._.omit(coinsHistoryComponent.values, ['expiryCoins', 'expiryText', 'icon']),
          data: transactions,
        },
      ) as unknown as ComponentDataValuesType;
      components[ComponentDataIdEnum.REWARDS_COIN_HISTORY] = coinsHistoryComponent;
    }
  }

  public async updateRewardCoinsInfo(
    components: Record<ComponentDataIdEnum, ComponentData>,
    coinsInfo: CustomerRewardBalanceType,
  ): Promise<void> {
    const { coins, promoCoins } = coinsInfo;
    const currentComponent =
      components[ComponentDataIdEnum.PROFILE_REWARDS_COINS_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_REWARDS_COINS_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_REWARDS_COINS_INFO_V2] ??
      components[ComponentDataIdEnum.REWARDS_APP_BAR_COINS_INFO] ??
      components[ComponentDataIdEnum.PROFILE_REWARDS_COINS_INFO_CARD_ISSUED];

    if (!currentComponent) {
      return;
    }
    currentComponent.values.rewardsCount = `${coins + promoCoins}`;
    components[currentComponent.id] = currentComponent;
  }

  public async updateProgressBarInfo(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const sbmProgressBar =
      components[ComponentDataIdEnum.SBM_PROFILE_PROGRESS_BAR_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_SBM_PROGRESS_BAR_INFO];

    const yesProgressBar =
      components[ComponentDataIdEnum.YES_BANK_PROFILE_PROGRESS_BAR_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_YES_BANK_PROGRESS_BAR_INFO];

    const dcbProgressBar =
      components[ComponentDataIdEnum.DCB_PROFILE_PROGRESS_BAR_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_DCB_PROGRESS_BAR_INFO];

    const iobProgressBar = components[ComponentDataIdEnum.MY_PROFILE_IOB_PROGRESS_BAR_INFO];

    if (sbmProgressBar) {
      this.updateSbmProgressBar(components, customer);
    } else if (yesProgressBar) {
      this.updateYesProgressBar(components, customer);
    } else if (dcbProgressBar) {
      this.updateDcbProgressBar(components, customer);
    } else if (iobProgressBar) {
      this.updateIobProgressBar(components, customer);
    }
    return;
  }

  public updateSbmProgressBar(components: Record<ComponentDataIdEnum, ComponentData>, customer: Customer): void {
    const currentComponent =
      components[ComponentDataIdEnum.SBM_PROFILE_PROGRESS_BAR_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_SBM_PROGRESS_BAR_INFO];

    if (currentComponent && !customer.customerSbmLeadDetails) {
      this.removeComponentDataById(components, currentComponent.id);
      return;
    } else if (!currentComponent) {
      return;
    }

    let progressBar = SbmProgressBarStageEnum.DEFAULT;
    const status = customer.customerSbmLeadDetails.status;
    const subStatus = customer.customerSbmLeadDetails.subStatus;
    for (const [key, value] of Object.entries(sbmProgressBarStatusMapping)) {
      if (value.includes(subStatus as CredilioGildSubStatusEnum)) {
        progressBar = key as SbmProgressBarStageEnum;
        break;
      }
    }
    progressBar =
      status === CredilioGildStatusEnum.CARD_TRACKING ? SbmProgressBarStageEnum.VKYC_COMPLETED : progressBar;
    const progressData = sbmProgressBarDetails[progressBar];

    currentComponent.values.currentStep = progressData.currentValue;
    currentComponent.values.nextStep = progressData.nextValue;
    currentComponent.values.progress = `${progressData.score}`;
    currentComponent.values.checkBoxColor = progressData.checkBoxColor;
    components[currentComponent.id] = currentComponent;
  }

  public updateYesProgressBar(components: Record<ComponentDataIdEnum, ComponentData>, customer: Customer): void {
    const currentComponent =
      components[ComponentDataIdEnum.YES_BANK_PROFILE_PROGRESS_BAR_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_YES_BANK_PROGRESS_BAR_INFO];

    if (currentComponent && !customer.customerYesBankLeadDetails) {
      this.removeComponentDataById(components, currentComponent.id);
      return;
    } else if (!currentComponent) {
      return;
    }

    let progressBar = YesProgressBarStageEnum.DEFAULT;
    const subStatus = customer.customerYesBankLeadDetails.subStatus;
    for (const [key, value] of Object.entries(yesProgressBarStatusMapping)) {
      if (value.includes(subStatus as YesBankCreditCardSubStatusEnum)) {
        progressBar = key as YesProgressBarStageEnum;
        break;
      }
    }
    const progressData = yesProgressBarDetails[progressBar];

    currentComponent.values.currentStep = progressData.currentValue;
    currentComponent.values.nextStep = progressData.nextValue;
    currentComponent.values.progress = `${progressData.score}`;
    currentComponent.values.checkBoxColor = progressData.checkBoxColor;
    components[currentComponent.id] = currentComponent;
  }

  public updateDcbProgressBar(components: Record<ComponentDataIdEnum, ComponentData>, customer: Customer): void {
    const currentComponent =
      components[ComponentDataIdEnum.DCB_PROFILE_PROGRESS_BAR_INFO] ??
      components[ComponentDataIdEnum.MY_PROFILE_DCB_PROGRESS_BAR_INFO];

    if (currentComponent && !customer.customerDcbLeadDetails) {
      this.removeComponentDataById(components, currentComponent.id);
      return;
    } else if (!currentComponent) {
      return;
    }

    let progressBar = DcbProgressBarStageEnum.DEFAULT;
    const status = customer.customerDcbLeadDetails.status;
    const subStatus = customer.customerDcbLeadDetails.subStatus;
    for (const [key, value] of Object.entries(dcbProgressBarStatusMapping)) {
      if (value.includes(subStatus as DcbCustomerSubStatusEnum)) {
        progressBar = key as DcbProgressBarStageEnum;
        break;
      }
    }
    progressBar = status === DcbCustomerStatusEnum.CARD_TRACKING ? DcbProgressBarStageEnum.VKYC_COMPLETED : progressBar;
    const progressData = dcbProgressBarDetails[progressBar];

    currentComponent.values.currentStep = progressData.currentValue;
    currentComponent.values.nextStep = progressData.nextValue;
    currentComponent.values.progress = `${progressData.score}`;
    currentComponent.values.checkBoxColor = progressData.checkBoxColor;
    components[currentComponent.id] = currentComponent;
  }

  public async updateIobProgressBar(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const currentComponent = components[ComponentDataIdEnum.MY_PROFILE_IOB_PROGRESS_BAR_INFO];

    const iobCustomerDetails = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    if (currentComponent && !iobCustomerDetails) {
      this.removeComponentDataById(components, currentComponent.id);
      return;
    } else if (!currentComponent) {
      return;
    }

    const status = iobCustomerDetails?.status as IobStatusEnum;
    const progressBar = iobProgressBarStatusMapping[status] ?? IobProgressBarStageEnum.DEFAULT;
    const progressData = iobProgressBarDetails[progressBar];

    currentComponent.values.currentStep = progressData.currentValue;
    currentComponent.values.nextStep = progressData.nextValue;
    currentComponent.values.progress = `${progressData.score}`;
    currentComponent.values.checkBoxColor = progressData.checkBoxColor;
    components[currentComponent.id] = currentComponent;
  }

  public async updateCustomerSecuredCardJourneyVariationScreen({
    components,
    componentIdsToUpdate,
    customer,
  }: {
    components: Record<ComponentDataIdEnum, ComponentData>;
    componentIdsToUpdate: ComponentDataIdEnum[];
    customer: Customer;
  }): Promise<void> {
    const variation = customer.securedCardVariation;

    componentIdsToUpdate.forEach((id) => {
      const component = components[id];
      if (!component) {
        return;
      }
      const action = component.values?.action;
      let screen = action?.screen;
      if (variation === SecuredCardVariationEnum.BENEFIT_VARIATION_A) {
        screen = CustomerScreenEnum.SECURED_CARDS_BUILD_YOUR_FD_SCREEN;
      } else if (variation === SecuredCardVariationEnum.LISTING_VARIATION_B) {
        screen = CustomerScreenEnum.SECURED_CARDS_CHOOSE_YOUR_CARD_SCREEN;
      }
      if (id === ComponentDataIdEnum.APPLY_NOW_BUTTON && variation) {
        component.values.action = Object.assign({}, action, {
          screen,
          target: 'INAPP',
          event: {
            analyticsTools: [AnalyticsToolsEnum.CLEVER_TAP, AnalyticsToolsEnum.MIX_PANEL],
            eventName: 'button_clicked',
            eventProperties: {
              buttonName: 'APPLY_NOW',
              creditCardJourneyType: customer.creditCardJourneyType,
              unificationVariation: variation,
              nextScreen: screen,
            },
          },
        });
      } else if (action) {
        component.values.action = Object.assign({}, action, { screen });
      }
      components[id] = component;
    });
  }

  public getAppBarDetails(
    viewComponent: ScreenViewType,
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
  ): AppBarDetailsType {
    const appBarDetails = {} as AppBarDetailsType;

    // Extract all component IDs (both old and new format)
    const allComponentIds: ComponentDataIdEnum[] = [];

    viewComponent.items.forEach((item) => {
      // New nested format with componentIds
      if (item.componentIds && Array.isArray(item.componentIds) && item.componentIds.length > 0) {
        item.componentIds.forEach((subItem) => {
          if (subItem?.id) {
            allComponentIds.push(subItem.id);
          }
        });
      }
      // Old format - backward compatibility
      else if (item.id) {
        allComponentIds.push(item.id);
      }
    });

    // Process all extracted component IDs
    allComponentIds.forEach((componentId) => {
      const details = processedComponents[componentId]?.values ?? {};

      if (
        [
          ComponentDataIdEnum.PROFILE_USER_INFO,
          ComponentDataIdEnum.MY_PROFILE_USER_INFO,
          ComponentDataIdEnum.PROFILE_USER_INFO_CARD_ISSUED,
          ComponentDataIdEnum.NOT_ELIGIBLE_PROFILE_USER_INFO,
        ].includes(componentId)
      ) {
        Object.assign(appBarDetails, {
          profileDetails: details,
        });
      }
      if (
        [
          ComponentDataIdEnum.PROFILE_REWARDS_COINS_INFO,
          ComponentDataIdEnum.PROFILE_REWARDS_COINS_INFO_CARD_ISSUED,
          ComponentDataIdEnum.MY_PROFILE_REWARDS_COINS_INFO,
          ComponentDataIdEnum.MY_PROFILE_REWARDS_COINS_INFO_V2,
          ComponentDataIdEnum.REWARDS_APP_BAR_COINS_INFO,
        ].includes(componentId)
      ) {
        Object.assign(appBarDetails, {
          rewardsDetails: details,
        });
      }
      if (
        [
          ComponentDataIdEnum.PROFILE_NOTIFICATION_INFO,
          ComponentDataIdEnum.PROFILE_NOTIFICATION_INFO_CARD_ISSUED,
          ComponentDataIdEnum.NOT_ELIGIBLE_PROFILE_NOTIFICATION_INFO,
        ].includes(componentId)
      ) {
        Object.assign(appBarDetails, {
          notificationDetails: details,
        });
      }
      if ([ComponentDataIdEnum.PROFILE_HELP_BUTTON].includes(componentId)) {
        Object.assign(appBarDetails, {
          helpButtonDetails: details,
        });
      }
    });

    return appBarDetails as AppBarDetailsType;
  }

  public async updateDynamicBureauBanner(
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    component: ScreenViewType,
  ): Promise<ScreenViewType> {
    const bureauReport = await BureauReportService.getByCustomerId(customer.id);
    if (!bureauReport?.report?.score) {
      return component;
    }
    const bureauScoreComponent = processedComponents[ComponentDataIdEnum.BUREAU_SCORE_BASED_BANNER];
    const bureauOnTimePaymentComponent = processedComponents[ComponentDataIdEnum.ON_TIME_PAYMENT_BASED_BANNER];
    const bureauCreditUtilizationComponent = processedComponents[ComponentDataIdEnum.CREDIT_UTILIZATION_BASED_BANNER];
    const bureauAgeComponent = processedComponents[ComponentDataIdEnum.BUREAU_AGE_BASED_BANNER];
    const bureauActiveAccountComponent = processedComponents[ComponentDataIdEnum.BUREAU_ACTIVE_ACCOUNT_BASED_BANNER];

    const score = bureauReport.report.score;
    const onTimePayment = BureauReportService.getOnTimePaymentPercent(bureauReport.report);
    const creditUtilization = BureauReportService.calculateCreditCardUtilizationPercent(bureauReport.report);
    const creditAge = BureauReportService.getCreditAge(bureauReport.report);
    const activeAcount = BureauReportService.getAccountCount(bureauReport.report);
    let componentItemLength = 5;
    if (bureauScoreComponent?.values?.bureauScoreToCheck && score >= bureauScoreComponent.values.bureauScoreToCheck) {
      componentItemLength--;
      this.removeComponentDataById(processedComponents, ComponentDataIdEnum.BUREAU_SCORE_BASED_BANNER);
    }
    if (
      bureauOnTimePaymentComponent?.values?.onTimePaymentPercentageToCheck &&
      onTimePayment.data >= bureauOnTimePaymentComponent.values.onTimePaymentPercentageToCheck
    ) {
      componentItemLength--;
      this.removeComponentDataById(processedComponents, ComponentDataIdEnum.ON_TIME_PAYMENT_BASED_BANNER);
    }
    if (
      bureauCreditUtilizationComponent?.values?.creditUtilizationToCheck &&
      creditUtilization.data <= bureauCreditUtilizationComponent.values.creditUtilizationToCheck
    ) {
      componentItemLength--;
      this.removeComponentDataById(processedComponents, ComponentDataIdEnum.CREDIT_UTILIZATION_BASED_BANNER);
    }
    if (
      bureauAgeComponent?.values?.bureauAgeToCheck &&
      creditAge.data?.years >= bureauAgeComponent.values.bureauAgeToCheck
    ) {
      componentItemLength--;
      this.removeComponentDataById(processedComponents, ComponentDataIdEnum.BUREAU_AGE_BASED_BANNER);
    }
    if (
      bureauActiveAccountComponent?.values?.activeAccountsToCheck &&
      activeAcount.data <= bureauActiveAccountComponent.values.activeAccountsToCheck
    ) {
      componentItemLength--;
      this.removeComponentDataById(processedComponents, ComponentDataIdEnum.BUREAU_ACTIVE_ACCOUNT_BASED_BANNER);
    }
    if (componentItemLength === 1 && component.data?.properties) {
      component.data.properties = _.pick(component.data.properties, ['autoScroll', 'dotIndicator', 'height', 'width']);
    }
    return component;
  }

  public async updateCustomerScreenViewComponents(
    userCategoryType: RewardsUserCategoryEnum | UserCategoryEnum,
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    viewComponents: ScreenViewType[],
    customer: Customer,
    screen: CustomerScreenEnum,
  ): Promise<ScreenViewType[]> {
    const shouldMergeYesDualCardComponents =
      customer?.customerYesBankLeadDetails?.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_DUAL &&
      (userCategoryType as UserCategoryEnum) === UserCategoryEnum.YES_BANK_CARD_ISSUED_USER;

    if (screen === CustomerScreenEnum.REWARDS_DETAILS_SCREEN) {
      viewComponents = await this.updateRewardsListing(processedComponents, viewComponents, customer);
    }

    for (let index = 0; index < viewComponents.length; index++) {
      // Update Dynamic Banner through CT and Based on Bureau Rating
      let component = viewComponents[index];
      if (component.isBureauBasedComponent) {
        component = await this.updateDynamicBureauBanner(processedComponents, customer, component);
      }

      if (component.dynamicBannerType) {
        component = await this.updateDynamicCTBanner(processedComponents, component, customer);
      }
      viewComponents[index] = component;

      // Update Card Banner if Card is Closed

      if ([ComponentTypeEnum.DARK_CARD_DETAILS].includes(component.componentType)) {
        if (shouldMergeYesDualCardComponents) {
          const billAndQrSection = viewComponents.find(
            (viewComponent) => viewComponent.componentType === ComponentTypeEnum.BILL_AND_QR_SECTION,
          );

          const billAndQrComponentIds =
            billAndQrSection?.items
              ?.filter((item) => item.id && processedComponents[item.id as ComponentDataIdEnum])
              .map((item) => item.id as ComponentDataIdEnum) ?? [];

          const multiCardItems = component.items
            .filter((item) =>
              [
                ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_MASTER,
                ComponentDataIdEnum.YES_CREDIT_CARD_DETAILS_RUPAY,
              ].includes(item.id as ComponentDataIdEnum),
            )
            .map((item, itemIndex) => ({
              order: itemIndex + 1,
              componentIds: [
                { id: item.id as ComponentDataIdEnum, order: 1 },
                ...billAndQrComponentIds.map((componentId, sectionIndex) => ({
                  id: componentId,
                  order: sectionIndex + 2,
                })),
              ],
            }));

          viewComponents[index] = {
            ...component,
            componentType: ComponentTypeEnum.MULTI_CARD_DETAILS,
            items: multiCardItems,
          };
          continue;
        }

        const updatedProperties = {
          contentColor: '#121212',
          bgGradiant: '#a5a5a5,#a5a5a5',
          isCardClosed: true,
        };

        const isSbmCardClosed =
          customer?.customerSbmSummary?.cardClosed &&
          [UserCategoryEnum.CARD_ISSUED_USER, UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER].includes(
            userCategoryType as UserCategoryEnum,
          );

        const isDcbCardClosed =
          customer?.customerDcbSummary?.cardClosed &&
          [UserCategoryEnum.DCB_CARD_ISSUED_USER, UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER].includes(
            userCategoryType as UserCategoryEnum,
          );

        const isIobCardClosed =
          customer?.customerIobNovioLeadDetails?.cardClosed &&
          [UserCategoryEnum.IOB_CARD_ISSUED_USER, UserCategoryEnum.IOB_CARD_CLOSED_AND_SBM_NEW_USER].includes(
            userCategoryType as UserCategoryEnum,
          );

        if (isSbmCardClosed || isDcbCardClosed || isIobCardClosed) {
          viewComponents[index] = {
            ...component,
            data: {
              ...component.data,
              properties: updatedProperties,
            },
          };
        }
      }
    }

    const sbmSummary = customer?.customerSbmSummary;
    const dcbSummary = customer?.customerDcbSummary;

    const shouldHideSbmComponents = sbmSummary?.cardClosed && !dcbSummary;

    const shouldHideDcbComponents = dcbSummary?.cardClosed && !sbmSummary;

    viewComponents = viewComponents.filter((viewComponent) => {
      if (shouldMergeYesDualCardComponents && viewComponent.componentType === ComponentTypeEnum.BILL_AND_QR_SECTION) {
        return false;
      }

      if (
        [
          ComponentTypeEnum.BILL_AND_QR_SECTION,
          ComponentTypeEnum.DYNAMIC_NUDGE,
          ComponentTypeEnum.CREDIT_LIMIT_ENHANCEMENT_SECTION,
        ].includes(viewComponent.componentType) &&
        (shouldHideSbmComponents || shouldHideDcbComponents)
      ) {
        return false;
      }
      return true;
    });

    return viewComponents;
  }

  private async updateRewardsListing(
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    viewComponents: ScreenViewType[],
    customer: Customer,
  ): Promise<ScreenViewType[]> {
    const allRewards = await RewardsService.getAllRewardsForCustomerScreen(customer);
    if (!allRewards.length) {
      return viewComponents;
    }

    const rewardsByCategory = _.groupBy(allRewards, 'category');

    let updatedRewardsComponents: ScreenViewType[] = [];
    let currentOrder = 1;

    for (const [category, rewards] of Object.entries(rewardsByCategory)) {
      const items = rewards.map((reward, i) => ({
        id: reward.id,
        order: i + 1,
      })) as ComponentItemType[];

      const rewardMap = _.keyBy(
        rewards.map((reward) => ({ values: reward })),
        'values.id',
      );
      Object.assign(processedComponents, rewardMap);
      const max = Math.max(...rewardsByCategory[category].map((obj) => obj.savings));

      const categoryComponent = await ComponentData.find(category);
      const values = categoryComponent?.values;
      if (values) {
        const title = values.title && values.title.replace('#parameter#', `${max}%`);
        const actionSubHeader = customer.customerSbmLeadDetails?.cardIssued ? '' : values.action?.subHeader;
        const updateData = {
          data: {
            title,
            properties: {
              description: values.description,
              highlightedWords: values.highlightedWords,
            },
            action: { ...values?.action, subHeader: actionSubHeader },
          },
          items,
          maxCategory: max,
          order: currentOrder++,
        };
        updatedRewardsComponents.push(updateData as unknown as ScreenViewType);
      }
    }
    updatedRewardsComponents = _.orderBy(updatedRewardsComponents, 'maxCategory', 'desc');

    const updatedViewComponents: ScreenViewType[] = [];

    viewComponents.forEach((component, index) => {
      if (component.componentType !== ComponentTypeEnum.REWARDS_LISTING) {
        updatedViewComponents.push({ ...component, order: updatedViewComponents.length + 1 });
        return;
      }
      let currentOrder = index + 1;
      updatedRewardsComponents.forEach((updatedComponent) => {
        updatedViewComponents.push({
          ...component,
          ..._.omit(updatedComponent, 'maxCategory'),
          order: currentOrder++,
        });
      });
    });

    return updatedViewComponents;
  }

  private async updateDynamicCTBanner(
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    component: ScreenViewType,
    customer: Customer,
  ): Promise<ScreenViewType> {
    const { dynamicBannerType } = component;
    if (dynamicBannerType === OfferBannerTypeEnum.WELCOME_OFFER) {
      component = await this.processBanner(
        CustomerScreenEnum.CUSTOMER_DASHBOARD,
        OfferBannerTypeEnum.WELCOME_OFFER,
        processedComponents,
        component,
        customer,
      );
    } else if (dynamicBannerType === OfferBannerTypeEnum.PROMOTIONAL) {
      component = await this.processBanner(
        CustomerScreenEnum.CUSTOMER_DASHBOARD,
        OfferBannerTypeEnum.PROMOTIONAL,
        processedComponents,
        component,
        customer,
      );
    } else if (dynamicBannerType === OfferBannerTypeEnum.MONEY_BACK_GUARANTEE) {
      component = await this.processBanner(
        CustomerScreenEnum.CUSTOMER_DASHBOARD,
        OfferBannerTypeEnum.MONEY_BACK_GUARANTEE,
        processedComponents,
        component,
        customer,
      );
    }
    return component;
  }

  private async processBanner(
    screen: CustomerScreenEnum,
    type: OfferBannerTypeEnum,
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    component: ScreenViewType,
    customer: Customer,
  ): Promise<ScreenViewType> {
    const offerBanners = await OfferBannerService.getMultipleDynamicBanner({
      screen,
      type,
      customerId: customer.id,
    });
    if (!offerBanners.length) {
      return component;
    }

    let height;
    let width;

    // Create new items array based on offerBanners
    const newItems: ComponentItemType[] = [];

    for (let index = 0; index < offerBanners.length; index++) {
      const banner = offerBanners[index];
      const componentId = `${type}_BANNER_${index}` as ComponentDataIdEnum;

      height = banner.meta?.height as number;
      width = banner.meta?.width as number;
      const bannerName = banner.meta?.bannerName;
      const campaignName = banner?.campaignName;
      const createdAt = banner?.createdAt
        ? DateTime.fromJSDate(banner?.createdAt as unknown as Date).toFormat('dd/MM/yyyy HH:mm:ss')
        : null;

      if (banner.targetUrl) {
        banner.targetUrl = banner.targetUrl.replace(
          '#customer_code',
          `${banner.targetUrl.includes('?') ? '&' : '?'}customerCode=${customer.code}`,
        );
      }

      let action = {};
      if (banner.target) {
        const actionDetails =
          banner.target === OfferBannerTargetEnum.INAPP
            ? { screen: banner.targetUrl }
            : [OfferBannerTargetEnum.WEBVIEW, OfferBannerTargetEnum.BROWSER].includes(
                banner.target as OfferBannerTargetEnum,
              )
            ? { targetUrl: banner.targetUrl }
            : {};

        action = {
          target: banner.target,
          ...actionDetails,
          event: {
            eventName: 'dynamic_banner_clicked',
            analyticsTools: [AnalyticsToolsEnum.MIX_PANEL, AnalyticsToolsEnum.CLEVER_TAP],
            eventProperties: {
              bannerName,
              campaignName,
              createdAt,
              bannerOrder: index + 1,
            },
          },
        };
      }

      const bannerDetail = {
        image: banner.image,
        startDate: banner.startDate,
        endDate: banner.endDate,
        ...(banner.target ? { action } : {}),
      };

      processedComponents[componentId] = {
        id: componentId,
        values: bannerDetail,
      } as ComponentData;

      newItems.push({
        id: componentId,
        order: index + 1,
      } as ComponentItemType);
    }

    // Replace items with new items based on offerBanners
    component.items = newItems;

    if (component.data?.properties) {
      component.data.properties = Object.assign({}, component.data.properties, {
        height,
        width,
      });
    }
    return component;
  }

  public async updateMonthlyRewardProgress(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const component = components[ComponentDataIdEnum.REWARDS_MILESTONE] as ComponentData;
    if (!component) {
      return;
    }

    const { isEligible, threshold } = await RewardMilestoneService.isCustomerEligibleForMilestone(customer);

    if (!isEligible) {
      this.removeComponentDataById(components, ComponentDataIdEnum.REWARDS_MILESTONE);
      return;
    }
    let latestMilestone = await RewardMilestoneService.getLatestRewardMilestone(customer.id);

    const { promoEarned, rewardsEarned } = await RewardsService.getCurrentMonthEarnedCoins(customer.id);

    const totalEarned = latestMilestone?.isPromoCoinsAdded ? promoEarned + rewardsEarned : rewardsEarned;

    if (!latestMilestone) {
      if (isEligible) {
        latestMilestone = await RewardMilestoneService.createMilestone(
          customer.id,
          RewardMilestoneTierEnum.TIER_1,
          threshold,
        );
      }
    }

    const milestones = latestMilestone?.milestones?.data as RewardMilestoneDataType[];
    const componentMilestone = component.values.milestones as unknown as RewardMilestoneTierEnum[];

    const updatedMilestones = [
      ...componentMilestone,
      ...milestones.map((milestone, index) => {
        return {
          isBonusGranted: milestone.isBonusGranted,
          target: `${milestone.target}`,
          reward: `+${milestone.reward}`,
          order: index + 1,
        };
      }),
    ];
    if (component.values) {
      component.values.totalCoins = totalEarned as unknown as string;
      component.values.maxTarget = milestones[milestones.length - 1]?.target;
      component.values.milestones = updatedMilestones as unknown as RewardMilestoneDataType[];
    }
    components[component.id] = component;
  }

  public removeComponentDataById(
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    componentId: ComponentDataIdEnum,
  ): void {
    if (processedComponents[componentId]) {
      delete processedComponents[componentId];
    }
  }

  public updateYesHeaderBanner(components: Record<ComponentDataIdEnum, ComponentData>): void {
    const currentComponent =
      components[ComponentDataIdEnum.YES_BANK_HEADER_BANNER_NEW_USER] ||
      components[ComponentDataIdEnum.YES_BANK_HEADER_BANNER_INTERMEDIATE_USER];

    if (!currentComponent) {
      return;
    }
    const values = _.omit(currentComponent.values, 'description');
    currentComponent.values = values;
    components[currentComponent.id] = currentComponent;
  }

  public updateYesResumeLink(components: Record<ComponentDataIdEnum, ComponentData>, customer: Customer): void {
    const currentComponent = components[ComponentDataIdEnum.YES_BANK_HEADER_BANNER_INTERMEDIATE_USER];
    const novioAwaitCard = components[ComponentDataIdEnum.YES_BANK_NOVIO_CARD_AWAIT];
    const yesBankStickyButton = components[ComponentDataIdEnum.YES_BANK_NOVIO_CARD_CONTINUE_MY_APPLICATION];
    const journeyProgressDetails = components[ComponentDataIdEnum.YES_BANK_JOURNEY_PROGRESS_DETAILS];
    const yesIntermediateUserHeader = components[ComponentDataIdEnum.YES_NOVIO_INTERMEDIATE_USER_HEADER];
    if (
      !currentComponent &&
      !novioAwaitCard &&
      !yesBankStickyButton &&
      !journeyProgressDetails &&
      !yesIntermediateUserHeader
    ) {
      return;
    }

    const isYesAceVariant =
      !customer?.customerYesBankLeadDetails?.creditCardVariant ||
      customer.customerYesBankLeadDetails.creditCardVariant === SecuredCreditCardVariantEnum.YES_NOVIO_ACE;

    if (yesIntermediateUserHeader && isYesAceVariant) {
      yesIntermediateUserHeader.values.heading = 'Get your YES BANK ACE';
      yesIntermediateUserHeader.values.subHeading = 'RuPay Credit Card';
      components[yesIntermediateUserHeader.id] = yesIntermediateUserHeader;
    }

    const credilioLeadId = customer?.customerYesBankLeadDetails?.credilioLeadId;
    if (currentComponent) {
      const targetUrl = currentComponent.values?.action?.targetUrl;
      if (!currentComponent.values.action) {
        currentComponent.values.action = {};
      }
      currentComponent.values.action.targetUrl = targetUrl?.replace('#parameter#', String(credilioLeadId));
      components[currentComponent.id] = currentComponent;
    }

    if (yesBankStickyButton) {
      const targetUrl = yesBankStickyButton.values?.action?.targetUrl;
      if (!yesBankStickyButton.values.action) {
        yesBankStickyButton.values.action = {};
      }
      yesBankStickyButton.values.action.targetUrl = targetUrl?.replace('#parameter#', String(credilioLeadId));
      components[yesBankStickyButton.id] = yesBankStickyButton;
    }

    if (novioAwaitCard) {
      const targetUrl = novioAwaitCard.values?.action?.targetUrl;
      if (!novioAwaitCard.values.action) {
        novioAwaitCard.values.action = {};
      }
      novioAwaitCard.values.action.targetUrl = targetUrl?.replace('#parameter#', String(credilioLeadId));
      components[novioAwaitCard.id] = novioAwaitCard;
    }

    if (journeyProgressDetails) {
      const targetUrl = journeyProgressDetails.values?.action?.targetUrl;
      if (!journeyProgressDetails.values.action) {
        journeyProgressDetails.values.action = {};
      }
      journeyProgressDetails.values.action.targetUrl = targetUrl?.replace('#parameter#', String(credilioLeadId));
      components[journeyProgressDetails.id] = journeyProgressDetails;
    }
  }

  public async updateNotEligibleReasonDetails(
    components: Record<ComponentDataIdEnum, ComponentData>,
    bureauReport: BureauReport | null,
    customer: Customer,
  ): Promise<void> {
    const currentComponent = components[ComponentDataIdEnum.NOT_ELIGIBLE_INFO];
    const report = bureauReport?.report;
    const reportType = bureauReport?.type;
    if (!currentComponent || reportType === BureauReportTypeEnum.NTC || !report) {
      return;
    }

    const { netMonthlySalary, annualIncome, employmentType, pincode } = customer;

    let actionData: NotEligibleActionDataType[] = [];

    const bureauScore = BureauReportService.getBureauScoreCategory(Number(report.score));
    const creditUtilizationData = BureauReportService.getCreditUtilizationCategory({
      report,
    });
    const incomeData = BureauReportService.getIncomeCategory(
      employmentType === CustomerEmploymentTypeEnum.SALARIED ? { netMonthlySalary } : { annualIncome },
    );
    const missedPaymentData = BureauReportService.getMissedPaymentCategory(report);
    const pincodeData = await BureauReportService.getPincodeEligibilityDetails(pincode, customer);

    const eligibilityDetails = [
      bureauScore,
      creditUtilizationData,
      missedPaymentData,
      incomeData,
      pincodeData,
    ] as unknown as NotEligibleDetailsDataType[];

    const filteredEligibilityDetails = this.filterAndSortData(eligibilityDetails);
    actionData = this.buildActionData(filteredEligibilityDetails);

    if (currentComponent.values?.action?.data) {
      currentComponent.values.action.data = actionData as unknown as Record<string, unknown>;
    }

    components[currentComponent.id] = currentComponent;
  }

  private filterAndSortData(data: NotEligibleDetailsDataType[]): NotEligibleDetailsDataType[] {
    const colorOrder = [NoRecommendationTilesColorEnum.RED, NoRecommendationTilesColorEnum.ORANGE];

    return data
      .filter((item) => item)
      .filter((item) => item?.color !== NoRecommendationTilesColorEnum.GREEN)
      .filter((item) =>
        item.type === NotEligibleDetailsTypeEnum.PINCODE ? item.color === NoRecommendationTilesColorEnum.RED : true,
      )
      .sort((data1, data2) => colorOrder.indexOf(data1?.color) - colorOrder.indexOf(data2?.color));
  }

  private buildActionData(data: NotEligibleDetailsDataType[]): NotEligibleActionDataType[] {
    const actionData: NotEligibleActionDataType[] = [];

    for (const eligibilityDetails of data) {
      const config = NotEligibleTitleDescriptionConfig[eligibilityDetails.type];
      if (!config) {
        continue;
      }

      const color = eligibilityDetails?.color === NoRecommendationTilesColorEnum.RED ? '#EE4D37' : '#EF8D32';

      actionData.push({
        title: config.title,
        ...(config.subTitle ? { description: config.subTitle } : {}),
        color,
        ...(eligibilityDetails.value ? { value: eligibilityDetails.value } : {}),
        highlightedWords: [{ text: eligibilityDetails.label || '', color }],
      });
    }
    return actionData;
  }

  public async updateRewardsTierBanner(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    appVersion?: string,
    simBindingSignature?: string,
  ): Promise<void> {
    const currentComponent = components[ComponentDataIdEnum.TIER_UPGRADE_BANNER];

    if (!currentComponent) {
      return;
    }

    const iobCustomerDetails = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    const pricingTier = VoucherPricingService.getCustomerPricingTier({
      customerSbmLeadDetails: customer.customerSbmLeadDetails,
      customerDcbLeadDetails: customer.customerDcbLeadDetails,
      customerYesBankLeadDetails: customer.customerYesBankLeadDetails,
      customerSbmSummary: customer.customerSbmSummary,
      customerDcbSummary: customer.customerDcbSummary,
      customerIobLeadDetails: iobCustomerDetails
        ? { isCardIssued: iobCustomerDetails.cardIssued, fdAmount: iobCustomerDetails.meta?.fdAmount }
        : null,
    });

    const tierUpgradeBanner = await RewardsService.getRewardsTierUpgradeBanner(
      pricingTier,
      appVersion,
      customer,
      simBindingSignature,
    );
    if (!tierUpgradeBanner) {
      this.removeComponentDataById(components, ComponentDataIdEnum.TIER_UPGRADE_BANNER);
      return;
    }
    currentComponent.values = tierUpgradeBanner;
    components[currentComponent.id] = currentComponent;
  }

  public async updateKnowMoreRewardsSection(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const currentComponent = components[ComponentDataIdEnum.KNOW_MORE_ABOUT_NOVIO_REWARDS];
    if (!currentComponent || !customer) {
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const values = currentComponent.values as Record<string, any>;
    const action = values?.action;
    const bottomSheetItems = action?.bottomSheetContent?.data?.items;
    if (!Array.isArray(bottomSheetItems)) {
      this.removeComponentDataById(components, ComponentDataIdEnum.KNOW_MORE_ABOUT_NOVIO_REWARDS);
      return;
    }

    const stickyButtonDetails = await this.getCustomerStickyButtonDetails(components);
    if (!stickyButtonDetails?.button) {
      this.removeComponentDataById(components, ComponentDataIdEnum.KNOW_MORE_ABOUT_NOVIO_REWARDS);
      return;
    }

    const updatedItems = bottomSheetItems
      .map((item) => {
        if (!item || typeof item !== 'object') {
          return item;
        }
        if (item.type !== 'STICKY_TRANSPARENT_BUTTON') {
          return item;
        }

        const stickyButton = stickyButtonDetails.button as ComponentDataIdEnum;

        const matchedButtons = (item.data?.items ?? [])
          .filter((btn: ComponentDataIdEnum) => btn === stickyButton)
          .map(() =>
            stickyButtonDetails.component?.values
              ? {
                  ...stickyButtonDetails.component?.values,
                  action: {
                    ...stickyButtonDetails.component?.values?.action,
                    event: {
                      ...stickyButtonDetails.component?.values?.action?.event,
                      eventProperties: {
                        buttonName:
                          stickyButtonDetails.component?.values?.action?.event?.eventProperties?.buttonName ||
                          'APPLY_NOW',
                        lender:
                          stickyButtonDetails.button === ComponentDataIdEnum.SECURED_SBM_APPLY_NOW_BUTTON
                            ? 'SBM'
                            : stickyButtonDetails.button === ComponentDataIdEnum.SECURED_DCB_APPLY_NOW_BUTTON
                            ? 'DCB'
                            : stickyButtonDetails.button === ComponentDataIdEnum.SECURED_IOB_APPLY_NOW_BUTTON
                            ? 'IOB'
                            : stickyButtonDetails.button === ComponentDataIdEnum.APPLY_NOW_BUTTON
                            ? 'UNIFICATION_JOURNEY'
                            : 'YES_BANK',
                        screenName: 'KNOW_MORE_CARD_DETAILS',
                      },
                    },
                  },
                }
              : null,
          )
          .filter(Boolean);

        return matchedButtons.length ? { ...item, data: { ...item.data, items: matchedButtons } } : null;
      })
      .filter(Boolean);

    if (!updatedItems.length) {
      this.removeComponentDataById(components, ComponentDataIdEnum.KNOW_MORE_ABOUT_NOVIO_REWARDS);
      return;
    }

    currentComponent.values = {
      ...values,
      action: {
        ...action,
        event: {
          ...action.event,
          eventProperties: {
            ...action.event?.eventProperties,
            lender:
              stickyButtonDetails.button === ComponentDataIdEnum.SECURED_SBM_APPLY_NOW_BUTTON
                ? 'SBM'
                : stickyButtonDetails.button === ComponentDataIdEnum.SECURED_DCB_APPLY_NOW_BUTTON
                ? 'DCB'
                : stickyButtonDetails.button === ComponentDataIdEnum.SECURED_IOB_APPLY_NOW_BUTTON
                ? 'IOB'
                : stickyButtonDetails.button === ComponentDataIdEnum.APPLY_NOW_BUTTON
                ? 'UNIFICATION_JOURNEY'
                : 'YES_BANK',
          },
        },
        bottomSheetContent: {
          ...action.bottomSheetContent,
          data: {
            ...action.bottomSheetContent?.data,
            items: updatedItems,
          },
        },
      },
    };
    components[currentComponent.id] = currentComponent;
  }

  public async updateNovioScoreSection(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const currentComponent = components[ComponentDataIdEnum.NOVIO_SCORE_BANNER];
    if (!currentComponent || !customer) {
      return;
    }

    const bureauReport = await BureauReportService.getByCustomerId(customer.id);
    let novioScore = 0;
    if (bureauReport?.report?.score) {
      novioScore = bureauReport.report.score;
    }
    if (novioScore >= 750) {
      this.removeComponentDataById(components, ComponentDataIdEnum.NOVIO_SCORE_BANNER);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const values = currentComponent.values as Record<string, any>;
    const action = values?.action;
    const bottomSheetItems = action?.bottomSheetContent?.action;
    if (!bottomSheetItems) {
      return;
    }
    const stickyButtonDetails = await this.getCustomerStickyButtonDetails(components);
    if (!stickyButtonDetails?.button) {
      this.removeComponentDataById(components, ComponentDataIdEnum.NOVIO_SCORE_BANNER);
      return;
    }

    const updatedAction =
      bottomSheetItems?.type === 'STICKY_TRANSPARENT_BUTTON' &&
      bottomSheetItems?.data?.items?.includes(stickyButtonDetails.button)
        ? {
            ...bottomSheetItems,
            data: {
              title: stickyButtonDetails.component?.values.title,
              ...stickyButtonDetails.component?.values?.action,
              event: {
                analyticsTools: [AnalyticsToolsEnum.CLEVER_TAP, AnalyticsToolsEnum.MIX_PANEL],
                eventName: 'button_clicked',
                eventProperties: {
                  buttonName:
                    (
                      stickyButtonDetails.component?.values?.title ||
                      stickyButtonDetails.component?.values?.action?.title ||
                      ''
                    )
                      .toUpperCase()
                      .replace(/\s+/g, '_') || '',
                  screenName: 'NOVIO_SCORE_BOTTOM_SHEET',
                },
              },
            },
          }
        : bottomSheetItems;

    if (!updatedAction) {
      this.removeComponentDataById(components, ComponentDataIdEnum.NOVIO_SCORE_BANNER);
      return;
    }
    currentComponent.values = {
      ...values,
      action: {
        ...action,
        bottomSheetContent: {
          ...action.bottomSheetContent,
          action: updatedAction,
          novioScore: novioScore,
        },
      },
    };

    components[currentComponent.id] = currentComponent;
  }

  public async getCustomerStickyButtonDetails(
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
  ): Promise<{ button?: ComponentDataIdEnum; component?: ComponentData } | null> {
    const securedCardComponentIds = [
      ComponentDataIdEnum.SECURED_SBM_APPLY_NOW_BUTTON,
      ComponentDataIdEnum.SECURED_SBM_HEADLESS_APPLY_NOW_BUTTON,
      ComponentDataIdEnum.SECURED_DCB_APPLY_NOW_BUTTON,
      ComponentDataIdEnum.SECURED_IOB_APPLY_NOW_BUTTON,
      ComponentDataIdEnum.SBM_JOURNEY_PROGRESS_DETAILS,
      ComponentDataIdEnum.DCB_JOURNEY_PROGRESS_DETAILS,
      ComponentDataIdEnum.IOB_JOURNEY_PROGRESS_DETAILS,
      ComponentDataIdEnum.YES_BANK_JOURNEY_PROGRESS_DETAILS,
      ComponentDataIdEnum.YES_BANK_HEADER_BANNER_NEW_USER,
      ComponentDataIdEnum.APPLY_NOW_BUTTON,
      ComponentDataIdEnum.YES_NOVIO_APPLY_NOW_BUTTON,
    ];

    const existingSecuredCardComponentId = securedCardComponentIds.find((id) => processedComponents[id]);

    if (existingSecuredCardComponentId) {
      return { button: existingSecuredCardComponentId, component: processedComponents[existingSecuredCardComponentId] };
    }
    return null;
  }

  public updateNotEligibleCreditScoreDetails(
    components: Record<ComponentDataIdEnum, ComponentData>,
    bureauReport: BureauReport | null,
  ): void {
    const updateComponentIds = [ComponentDataIdEnum.CREDIT_SCORE_INFO_1, ComponentDataIdEnum.CREDIT_SCORE_INFO_2];

    const isComponentMissing = updateComponentIds.every((id) => !components[id]);

    if (isComponentMissing) {
      this.removeComponentDataById(components, ComponentDataIdEnum.CREDIT_SCORE_INFO_1);
      this.removeComponentDataById(components, ComponentDataIdEnum.CREDIT_SCORE_INFO_2);
      return;
    }

    const score = bureauReport?.report?.score;
    updateComponentIds.forEach((id) => {
      const currentComponent = components[id];

      if (!currentComponent) {
        return;
      }
      if (id === ComponentDataIdEnum.CREDIT_SCORE_INFO_1) {
        currentComponent.values.bureauScore = score ? String(score) : 'New To Credit';
      }

      if (id === ComponentDataIdEnum.CREDIT_SCORE_INFO_2) {
        const scoreMapping = score
          ? BureauScoreProjectionMapping.find((item) => score >= item.min && score <= item.max)?.projectionScore
          : '750+';
        currentComponent.values.bureauScore = scoreMapping;
      }
      components[id] = currentComponent;
    });
  }

  public async updateNovioCardJourneyProgressCards(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
    appVersion?: string,
  ): Promise<void> {
    await this.updateJourneyProgressComponent(
      components,
      [ComponentDataIdEnum.SBM_JOURNEY_PROGRESS_DETAILS, ComponentDataIdEnum.SBM_HEADLESS_JOURNEY_PROGRESS_DETAILS],
      customer,
      LenderEnum.CREDILIO_GILD,
      () => CustomerSpenseTimeline.query().where('customerId', customer.id).first(),
      { email: customer.customerSbmLeadDetails?.email, mobile: customer.customerSbmLeadDetails?.mobile },
    );

    await this.updateJourneyProgressComponent(
      components,
      ComponentDataIdEnum.DCB_JOURNEY_PROGRESS_DETAILS,
      customer,
      LenderEnum.DCB_NOVIO,
      () => DcbTimeline.query().where('customerId', customer.id).first(),
      { email: customer.customerDcbLeadDetails?.email, mobile: customer.customerDcbLeadDetails?.mobile },
    );

    const [sbmStatus, dcbStatus] = await Promise.all([
      CustomerScreenViewService.getSbmNovioStatus(customer),
      CustomerScreenViewService.getDcbNovioStatus(customer),
    ]);

    if (sbmStatus === CustomerNovioCardStatus.REJECTED) {
      await this.updateRejectedComponent(
        components,
        ComponentDataIdEnum.SBM_CARD_CROSS_SELL_HEADER,
        customer,
        LenderEnum.CREDILIO_GILD,
        () => CustomerSpenseTimeline.query().where('customerId', customer.id).first(),
      );
    }

    if (dcbStatus === CustomerNovioCardStatus.REJECTED) {
      await this.updateRejectedComponent(
        components,
        ComponentDataIdEnum.DCB_CARD_CROSS_SELL_HEADER,
        customer,
        LenderEnum.DCB_NOVIO,
        () => DcbTimeline.query().where('customerId', customer.id).first(),
      );
    }

    if (
      sbmStatus === CustomerNovioCardStatus.REJECTED &&
      dcbStatus === CustomerNovioCardStatus.REJECTED &&
      components[ComponentDataIdEnum.BOTH_CARD_REJECTED_CROSS_SELL_HEADER]?.values?.heading
    ) {
      const heading = String(components[ComponentDataIdEnum.BOTH_CARD_REJECTED_CROSS_SELL_HEADER].values.heading);
      if (heading.includes('#parameter#')) {
        components[ComponentDataIdEnum.BOTH_CARD_REJECTED_CROSS_SELL_HEADER].values.heading = 'novio Credit Card';
      }
    }

    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    if (iobCustomerDetail) {
      await this.updateIOBJourneyProgressComponent(
        components,
        ComponentDataIdEnum.IOB_JOURNEY_PROGRESS_DETAILS,
        iobCustomerDetail,
        customer,
        appVersion,
      );
    }

    await this.updateYesBankJourneyProgressComponent(
      components,
      ComponentDataIdEnum.YES_BANK_JOURNEY_PROGRESS_DETAILS,
      customer,
    );
  }

  private getHomePageApplicationComponentDataId(
    lender: LenderEnum,
    applicationType: HomePageApplicationTypeEnum,
  ): ComponentDataIdEnum | null {
    if (applicationType === HomePageApplicationTypeEnum.WIP) {
      if (lender === LenderEnum.SBM) {
        return ComponentDataIdEnum.SBM_JOURNEY_PROGRESS_DETAILS;
      }

      if (lender === LenderEnum.DCB_NOVIO) {
        return ComponentDataIdEnum.DCB_JOURNEY_PROGRESS_DETAILS;
      }

      if (lender === LenderEnum.IOB_NOVIO) {
        return ComponentDataIdEnum.IOB_JOURNEY_PROGRESS_DETAILS;
      }

      if (lender === LenderEnum.YES_NOVIO) {
        return ComponentDataIdEnum.YES_BANK_JOURNEY_PROGRESS_DETAILS;
      }

      return null;
    }

    if (applicationType === HomePageApplicationTypeEnum.REJECTED) {
      return ComponentDataIdEnum.CARD_REJECTED_APPLICATION;
    }

    if (applicationType === HomePageApplicationTypeEnum.CARD_CLOSED) {
      return ComponentDataIdEnum.CARD_CLOSED_APPLICATION;
    }

    return null;
  }

  public getHomePageMultiApplicationComponentDataIds(
    homePageNovioApplications: HomePageNovioApplicationType[],
  ): ComponentDataIdEnum[] {
    const componentDataIds = new Set<ComponentDataIdEnum>();

    for (const application of homePageNovioApplications) {
      const { lender, applicationType } = application;

      if (applicationType === HomePageApplicationTypeEnum.WIP) {
        componentDataIds.add(ComponentDataIdEnum.GET_NOVIO_CARD_5_MINUTES);

        const componentDataId = this.getHomePageApplicationComponentDataId(lender, applicationType);
        if (componentDataId) {
          componentDataIds.add(componentDataId);
        }

        continue;
      }

      if (applicationType === HomePageApplicationTypeEnum.REJECTED) {
        componentDataIds.add(ComponentDataIdEnum.CARD_CLOSED_AND_REJECTED_HEADER);
        componentDataIds.add(ComponentDataIdEnum.CARD_REJECTED_APPLICATION);
        continue;
      }

      if (applicationType === HomePageApplicationTypeEnum.CARD_CLOSED) {
        componentDataIds.add(ComponentDataIdEnum.CARD_CLOSED_AND_REJECTED_HEADER);
        componentDataIds.add(ComponentDataIdEnum.CARD_CLOSED_APPLICATION);
      }
    }

    return Array.from(componentDataIds);
  }

  private buildHomePageApplicationItemFromProcessedComponent(
    application: HomePageNovioApplicationType,
    order: number,
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
  ): HomePageApplicationItemType | null {
    const { lender, applicationType } = application;

    const componentDataId = this.getHomePageApplicationComponentDataId(lender, applicationType);
    if (!componentDataId) {
      return null;
    }

    const values = processedComponents[componentDataId]?.values;
    if (!values || !Object.keys(values).length) {
      return null;
    }

    const spreadValues = values as Omit<HomePageApplicationItemType, 'lender' | 'applicationType' | 'order'>;
    const applicationValues = {
      ...spreadValues,
      ...(spreadValues.heading
        ? { heading: this.replaceHomePageLenderParameter(String(spreadValues.heading), lender) }
        : {}),
    };

    return {
      lender,
      applicationType,
      order,
      ...applicationValues,
    };
  }

  private getHomePageLenderDisplayName(lender: LenderEnum): string {
    if (lender === LenderEnum.SBM || lender === LenderEnum.CREDILIO_GILD) {
      return 'SBM';
    }

    if (lender === LenderEnum.DCB_NOVIO) {
      return 'DCB';
    }

    if (lender === LenderEnum.IOB_NOVIO) {
      return 'IOB';
    }

    if (lender === LenderEnum.YES_NOVIO) {
      return 'YES';
    }

    return 'novio';
  }

  private replaceHomePageLenderParameter(value: string, lender: LenderEnum): string {
    return value.replace(/#parameter#/g, this.getHomePageLenderDisplayName(lender));
  }

  private buildHomePageCarouselHeaderItem(
    applicationType: HomePageApplicationTypeEnum,
    order: number,
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
  ): HomePageJourneyHeaderContentType {
    const componentDataId =
      applicationType === HomePageApplicationTypeEnum.WIP
        ? ComponentDataIdEnum.GET_NOVIO_CARD_5_MINUTES
        : ComponentDataIdEnum.CARD_CLOSED_AND_REJECTED_HEADER;
    const headerTemplate = processedComponents[componentDataId]?.values as Record<string, unknown> | undefined;

    return {
      order,
      title: String(headerTemplate?.title ?? ''),
      heading: String(headerTemplate?.heading ?? ''),
      subHeading: String(headerTemplate?.subHeading ?? headerTemplate?.sub_heading ?? ''),
    };
  }

  public wrapHomePageApplicationCarousels({
    screenView,
    processedComponents,
    homePageNovioApplications,
  }: {
    screenView: ScreenViewResponseType[];
    processedComponents: Record<ComponentDataIdEnum, ComponentData>;
    homePageNovioApplications: HomePageNovioApplicationType[];
  }): ScreenViewResponseType[] {
    if (!homePageNovioApplications.length) {
      return screenView;
    }

    const headerComponent = screenView.find(
      (component) => component.type === ComponentTypeEnum.SBM_JOURNEY_PROGRESS_HEADER,
    );
    const viewComponent = screenView.find(
      (component) => component.type === ComponentTypeEnum.SBM_JOURNEY_PROGRESS_VIEW,
    );

    if (!headerComponent || !viewComponent) {
      return screenView;
    }

    const headerSlides: HomePageJourneyHeaderContentType[] = [];
    const applicationSlides: HomePageApplicationItemType[] = [];

    for (const [index, application] of homePageNovioApplications.entries()) {
      const order = index + 1;
      const applicationItem = this.buildHomePageApplicationItemFromProcessedComponent(
        application,
        order,
        processedComponents,
      );

      if (!applicationItem) {
        continue;
      }

      headerSlides.push(this.buildHomePageCarouselHeaderItem(application.applicationType, order, processedComponents));
      applicationSlides.push(applicationItem);
    }

    if (!applicationSlides.length) {
      return screenView;
    }

    const hydratedScreenView = [...screenView];
    const headerIndex = hydratedScreenView.indexOf(headerComponent);
    const viewIndex = hydratedScreenView.indexOf(viewComponent);

    hydratedScreenView[headerIndex] = {
      type: ComponentTypeEnum.NOVIO_APPLICATION_HEADER,
      order: headerComponent.order,
      data: {
        items: headerSlides as unknown as ComponentDataValuesType[],
      },
    };

    hydratedScreenView[viewIndex] = {
      type: ComponentTypeEnum.NOVIO_APPLICATION,
      order: viewComponent.order,
      data: {
        items: applicationSlides as unknown as ComponentDataValuesType[],
      },
    };

    return hydratedScreenView;
  }

  private buildJourneyProgressValues(
    eventActionMapping: CustomerEventActionMapping,
    customer?: Customer,
    leadDetails?: { mobile?: number; email?: string },
  ): Omit<HomePageApplicationItemType, 'lender' | 'applicationType' | 'order'> {
    const { header, subHeader, bullets, infoText, step, timer, primaryAction, secondaryAction } = eventActionMapping;

    const updatedBullets = bullets?.list?.map((bullet) =>
      bullet
        .replace('#mobile#', String(leadDetails?.mobile ?? 'mobile'))
        .replace('#email#', leadDetails?.email ?? 'email'),
    );

    const primaryActionScreen = this.resolveSbmJourneyScreen(primaryAction?.screen, customer);
    const secondaryActionScreen =
      this.resolveSbmJourneyScreen(secondaryAction?.screen, customer) ?? secondaryAction?.screen;

    return {
      header,
      subHeader,
      ...(updatedBullets?.length ? { bullets: { list: updatedBullets } } : {}),
      infoText,
      step,
      timer,
      action: {
        title: primaryAction?.title,
        screen: primaryActionScreen,
        target: primaryAction?.target,
      },
      secondaryAction: secondaryAction
        ? {
            title: secondaryAction.title,
            screen: secondaryActionScreen,
            target: secondaryAction.target,
            heading: secondaryAction.heading,
          }
        : null,
    };
  }

  private isSbmJourneyLender(lenderId: LenderEnum): boolean {
    return lenderId === LenderEnum.CREDILIO_GILD || lenderId === LenderEnum.SBM;
  }

  private resolveSbmJourneyScreen(screen?: string, customer?: Customer): string | undefined {
    if (!screen) {
      return screen;
    }

    const isSbmApplyOrLandingScreen = [
      CustomerScreenEnum.SBM_LOGIN_BOTTOM_SHEET,
      CustomerScreenEnum.SBM_HEADLESS_GET_STARTED,
      CustomerScreenEnum.SBM_SDK_LANDING_MODULE,
      CustomerScreenEnum.SBM_HEADLESS_LANDING_MODULE,
    ].includes(screen as CustomerScreenEnum);

    if (!isSbmApplyOrLandingScreen) {
      return screen;
    }

    return SbmScreenResolver.resolveScreen(screen as CustomerScreenEnum, customer);
  }

  private shouldRefreshSbmJourneyMapping(
    eventActionMapping: CustomerEventActionMapping,
    customer: Customer,
    lenderId: LenderEnum,
  ): boolean {
    if (!this.isSbmJourneyLender(lenderId)) {
      return false;
    }

    const currentScreen = eventActionMapping.primaryAction?.screen;
    if (!currentScreen) {
      return false;
    }

    const expectedScreen = this.resolveSbmJourneyScreen(currentScreen, customer);
    return expectedScreen !== currentScreen;
  }

  private async updateJourneyProgressComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    componentKey: ComponentDataIdEnum | ComponentDataIdEnum[],
    customer: Customer,
    lenderId: LenderEnum,
    timelineQuery: () => Promise<{ response?: SpenseDecryptedDataType | DcbSpenseDecryptedDataType } | null>,
    leadDetails?: { mobile?: number; email?: string },
  ): Promise<void> {
    const componentKeys = (Array.isArray(componentKey) ? componentKey : [componentKey]).filter(
      (key) => components[key],
    );
    if (!componentKeys.length) {
      return;
    }

    let eventActionMapping = await EventActionMappingService.getCustomerEventActionMapping({
      customerId: customer.id,
      lenderId,
    });

    if (!eventActionMapping || this.shouldRefreshSbmJourneyMapping(eventActionMapping, customer, lenderId)) {
      const timeline = await timelineQuery();
      eventActionMapping = await EventActionMappingService.storeEventActionMappingForCustomer({
        response: timeline?.response,
        customerId: customer.id,
        lenderId,
      });
    }

    if (!eventActionMapping) {
      return;
    }

    const journeyProgressValues = this.buildJourneyProgressValues(eventActionMapping, customer, leadDetails);

    for (const key of componentKeys) {
      const component = components[key];
      const applicationType = component.values?.applicationType;
      const headingTemplate = String(component.values?.heading ?? '#parameter# novio Credit Card');
      component.values = {
        ...journeyProgressValues,
        heading: this.replaceHomePageLenderParameter(headingTemplate, lenderId),
        ...(applicationType ? { applicationType } : {}),
      };

      components[key] = component;
    }
  }

  private async updateRejectedComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    componentKey: ComponentDataIdEnum,
    customer: Customer,
    lenderId: LenderEnum,
    timelineQuery: () => Promise<{ response?: SpenseDecryptedDataType | DcbSpenseDecryptedDataType } | null>,
  ): Promise<void> {
    const component = components[componentKey];
    if (!component) {
      return;
    }

    let eventActionMapping = await EventActionMappingService.getCustomerEventActionMapping({
      customerId: customer.id,
      lenderId,
    });

    if (!eventActionMapping || this.shouldRefreshSbmJourneyMapping(eventActionMapping, customer, lenderId)) {
      const timeline = await timelineQuery();
      eventActionMapping = await EventActionMappingService.storeEventActionMappingForCustomer({
        response: timeline?.response,
        customerId: customer.id,
        lenderId,
      });
    }

    if (!eventActionMapping) {
      const lenderText = lenderId === LenderEnum.CREDILIO_GILD ? 'SBM' : 'DCB';
      component.values.title = `We couldn’t approve your \n ${lenderText} novio card this time`;
      component.values.subTitle = 'Your FD amount will be refunded within 6-7 working days to source bank account';
      components[componentKey] = component;
      return;
    }

    const { header, subHeader } = eventActionMapping;
    component.values.title = component?.values?.title?.replace('#parameter#', header?.text ?? '');
    component.values.subTitle = component?.values?.subTitle?.replace('#parameter#', subHeader?.text ?? '');

    if (component.values.heading) {
      component.values.heading = this.replaceHomePageLenderParameter(String(component.values.heading), lenderId);
    }

    components[componentKey] = component;
  }

  private async updateIOBJourneyProgressComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    componentKey: ComponentDataIdEnum,
    iobCustomerDetail: IobCustomerDetail,
    customer: Customer,
    appVersion?: string,
  ): Promise<void> {
    const component = components[componentKey];
    if (!component) {
      return;
    }

    const iobStatusActionMapping = await IobStatusActionMapping.query()
      .where({ status: iobCustomerDetail.status, subStatus: iobCustomerDetail.subStatus })
      .first();

    if (!iobStatusActionMapping) {
      return;
    }

    const { header, subHeader, bullets, infoText, step, primaryActionText } = iobStatusActionMapping;

    const applicationType = component.values?.applicationType;
    const { screen } = await IobCustomerService.checkScreen(customer, appVersion);

    component.values = {
      header,
      subHeader,
      bullets,
      infoText,
      step,
      action: {
        title: primaryActionText,
        screen,
        target: OfferBannerTargetEnum.INAPP,
      },
      heading: this.replaceHomePageLenderParameter(
        String(component.values?.heading ?? '#parameter# novio Credit Card'),
        LenderEnum.IOB_NOVIO,
      ),
      ...(applicationType ? { applicationType } : {}),
    };

    components[componentKey] = component;
  }

  private async updateYesBankJourneyProgressComponent(
    components: Record<ComponentDataIdEnum, ComponentData>,
    componentKey: ComponentDataIdEnum,
    customer: Customer,
  ): Promise<void> {
    const component = components[componentKey];
    if (!component) {
      return;
    }

    if (!customer.customerYesBankLeadDetails) {
      await customer.load('customerYesBankLeadDetails');
    }

    const yesBankCustomerDetail = customer.customerYesBankLeadDetails;
    if (!yesBankCustomerDetail) {
      return;
    }

    const yesBankStatusActionMapping = await YesBankStatusActionMapping.query()
      .where({
        status: yesBankCustomerDetail.status,
        subStatus: yesBankCustomerDetail.subStatus,
      })
      .first();

    const applicationType = component.values?.applicationType;
    const heading = this.replaceHomePageLenderParameter(
      String(component.values?.heading ?? '#parameter# novio Credit Card'),
      LenderEnum.YES_NOVIO,
    );

    if (!yesBankStatusActionMapping) {
      return;
    }

    const { header, subHeader, bullets, infoText, step, primaryActionText } = yesBankStatusActionMapping;

    component.values = {
      header,
      subHeader,
      bullets,
      infoText,
      step,
      action: {
        ...component.values?.action,
        title: primaryActionText,
      },
      heading,
      ...(applicationType ? { applicationType } : {}),
    };

    components[componentKey] = component;
  }

  public async updateFixedDepositBanner(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    this.removeComponentDataById(
      components,
      customer.showIob ? ComponentDataIdEnum.PRODUCT_INFO_BANNER : ComponentDataIdEnum.IOB_PRODUCT_INFO_BANNER,
    );
  }

  public async updateScanAndPayShortcut(
    components: Record<ComponentDataIdEnum, ComponentData>,
    customer: Customer,
  ): Promise<void> {
    const scanAndPayShortcut = components[ComponentDataIdEnum.MY_PROFILE_UPI_SHORTCUT] as ComponentData;
    if (!scanAndPayShortcut) {
      return;
    }

    const hasIssuedCard = await NovioCardsService.hasAnyNovioCardIssued(customer);
    if (!hasIssuedCard) {
      this.removeComponentDataById(components, ComponentDataIdEnum.MY_PROFILE_UPI_SHORTCUT);
    }
  }

  public async updateEnableUpiShortcut(componentDetails: ScreenViewType[], customer: Customer): Promise<void> {
    const enableUpiShortcutComponent = componentDetails.find(
      (component) => component.componentType === ComponentTypeEnum.ENABLE_UPI_SHORTCUT,
    );

    if (!enableUpiShortcutComponent) {
      return;
    }

    const isUpiShortcutEnabled = Utils.toBoolean(Env.get('ENABLE_UPI_SHORTCUT', false));
    const hasIssuedCard = await NovioCardsService.hasAnyNovioCardIssued(customer);
    const enableUpiShortcut = isUpiShortcutEnabled && hasIssuedCard;

    enableUpiShortcutComponent.data = {
      ...enableUpiShortcutComponent.data,
      enableUpiShortcut,
    };
  }

  public async updateOnArrivalFlightBookingTravelPromoEligibility(
    componentDetails: ScreenViewType[],
    customer: Customer,
  ): Promise<void> {
    const onArrivalFlightBookingComponent = componentDetails.find((component) =>
      [ComponentTypeEnum.ON_ARRIVAL_FLIGHT_BOOKING, ComponentTypeEnum.DYNAMIC_NUDGE].includes(component.componentType),
    );

    if (!onArrivalFlightBookingComponent) {
      return;
    }

    const { isEligible: eligibleForTravelPromoCoin } =
      await OnArrivalService.checkTravelPromoCoinsEligibility(customer);

    onArrivalFlightBookingComponent.data = {
      ...onArrivalFlightBookingComponent.data,
      eligibleForTravelPromoCoin,
    };
  }
}

export default new ScreenViewService();
