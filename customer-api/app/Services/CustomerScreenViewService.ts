import {
  ComponentDataIdEnum,
  UserCategoryEnum,
  ComponentActionType,
  ComponentDataValuesType,
  ScreenViewType,
  ComponentTypeEnum,
  RewardsUserCategoryEnum,
  AppThemeEnum,
  ComponentSubItemType,
  TargetEnum,
  ComponentItemType,
} from 'Contracts/enums/ScreenView';
import ComponentData from 'App/Models/ComponentData';
import Customer from 'App/Models/Customer';
import CustomerService from './CustomerService';
import Mobile from 'App/Models/Mobile';
import ComponentDataService from './ComponentDataService';
import ScreenViewService from './ScreenViewService';
import _ from 'lodash';
import ComponentService from './ComponentService';
import Component from 'App/Models/Component';
import { CreditCardJourneyTypeEnum, CustomerScreenEnum, SecuredCardVariationEnum } from 'Contracts/enums/Customer';
import RewardsService, { CustomerRewardBalanceType, VoucherMasterResponseType } from './RewardsService';
import ScreenView from 'App/Models/ScreenView';
import { PlatformEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import { DateTime } from 'luxon';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { CredilioGildStatusEnum, CredilioGildSubStatusEnum } from 'Contracts/enums/SbmSpense';
import CustomerJourneyExperienceService from './CustomerJourneyExperienceService';
import CustomerDeepLinkJourneyExperienceService from './CustomerDeepLinkJourneyExperienceService';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import NovioCardsService from 'App/Services/NovioCardsService';
import BureauReportService from './BureauReportService';
import Utils from 'App/Utils/Utils';
import BureauApiService from 'App/Libraries/BureauApiService';
import NotificationBannerService from './NotificationBannerService';
import { DcbCustomerStatusEnum, DcbCustomerSubStatusEnum } from 'Contracts/enums/DcbSpense';
import { SecuredCreditCardVariantDepositAmount } from 'Contracts/constants/SecuredCards';
import CustomerSpenseService from './CustomerSpenseService';
import { HomePageNovioApplicationType } from 'Contracts/types/NovioCards';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';
import { LenderEnum } from 'Contracts/enums/Lender';
import DcbSpenseService from './DcbSpenseService';
import { BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import VoucherMaster from 'App/Models/VoucherMaster';
import VoucherMasterV2 from 'App/Models/VoucherMasterV2';
import Database from '@ioc:Adonis/Lucid/Database';
import { RewardsCategoryFilterEnum } from 'Contracts/enums/Rewards';
import { RewardsCategoryFilterMap } from 'Contracts/constants/Rewards';
import { RewardsCategoryFilterType } from 'Contracts/types/Reward';
import VoucherPricingService, { VoucherPricingTierEnum } from './VoucherPricingService';
import { IobStatusEnum } from 'Contracts/enums/Iob';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';
import { CountType } from 'Contracts/types/Core';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';
import IobSimBindingService from 'App/Services/IobSimBindingService';
import UserCategoryService, { UserExperienceType } from 'App/Services/UserCategoryService';
import { SbmVersionEnum } from 'Contracts/enums/SbmHeadless';
import SbmScreenResolver from 'App/Utils/SbmScreenResolver';

const SPEND_VOUCHER_ELIGIBILITY_WINDOW_START_TS = Date.UTC(2026, 4, 31, 18, 30, 0, 0); // June 1 00:00 IST
const SPEND_VOUCHER_ELIGIBILITY_WINDOW_END_TS = Date.UTC(2026, 6, 31, 18, 30, 0, 0); // Aug 1 00:00 IST (exclusive)

export type ScreenViewDataType = {
  title?: string;
  dotIndicator?: boolean;
  action?: ComponentActionType;
  profileDetails?: ComponentDataValuesType;
  rewardsDetails?: ComponentDataValuesType;
  notificationDetails?: ComponentDataValuesType;
  items: ComponentDataValuesType[];
  coinBalance?: number;
  enableUpiShortcut?: boolean;
};

export type ScreenViewResponseType = {
  type: string;
  order: number;
  data: ScreenViewDataType;
};

class CustomerScreenViewService {
  private getSbmJourneyVersionComponentIdPairs(): { smt: ComponentDataIdEnum; headless: ComponentDataIdEnum }[] {
    return [
      {
        smt: 'REWARDS_HEADER_BANNER' as ComponentDataIdEnum,
        headless: 'REWARDS_HEADER_BANNER_HEADLESS' as ComponentDataIdEnum,
      },
      {
        smt: 'SBM_CREDIT_CARD_APPLY_NOW' as ComponentDataIdEnum,
        headless: 'SBM_HEADLESS_CREDIT_CARD_APPLY_NOW' as ComponentDataIdEnum,
      },
      {
        smt: 'GET_MY_CARD_BUTTON' as ComponentDataIdEnum,
        headless: 'GET_MY_CARD_HEADLESS_BUTTON' as ComponentDataIdEnum,
      },
      {
        smt: 'SECURED_SBM_APPLY_NOW_BUTTON' as ComponentDataIdEnum,
        headless: 'SECURED_SBM_HEADLESS_APPLY_NOW_BUTTON' as ComponentDataIdEnum,
      },
      {
        smt: 'SBM_JOURNEY_PROGRESS_DETAILS' as ComponentDataIdEnum,
        headless: 'SBM_HEADLESS_JOURNEY_PROGRESS_DETAILS' as ComponentDataIdEnum,
      },
    ];
  }

  public async canRefreshScreen(
    authUser: Mobile,
    isDiscoveryUser?: boolean,
    appVersion?: string,
  ): Promise<{ canRefresh: boolean }> {
    // Discovery users don't need refresh check
    if (isDiscoveryUser) {
      return { canRefresh: false };
    }
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const { homeExperience } = await this.getAndUpdateUserType(customer, appVersion);
    return { canRefresh: customer.meta.userCategory !== homeExperience };
  }

  public async getRewardsUserCategory(
    customer: Customer,
    coinsInfo: CustomerRewardBalanceType,
  ): Promise<RewardsUserCategoryEnum> {
    await customer.load('customerSbmLeadDetails');
    const isCardIssued = customer.customerSbmLeadDetails?.cardIssued;
    const { coins, promoCoins } = coinsInfo;

    // TODO This will be changed after upi
    const isUpiLinked = true;
    return isCardIssued || coins + promoCoins
      ? isUpiLinked
        ? RewardsUserCategoryEnum.REWARDS_CARD_OR_COIN_WITH_UPI
        : RewardsUserCategoryEnum.REWARDS_CARD_OR_COIN_WITHOUT_UPI
      : isUpiLinked
      ? RewardsUserCategoryEnum.REWARDS_NO_CARD_NO_COIN_WITH_UPI
      : RewardsUserCategoryEnum.REWARDS_NO_CARD_NO_COIN_WITHOUT_UPI;
  }

  public async getAndUpdateUserType(customer: Customer, appVersion?: string): Promise<UserExperienceType> {
    await CustomerService.loadCustomerDetails(customer);
    let eligibleForUpgrade = true;
    const [sbmNovioStatus, yesNovioStatus, dcbNovioStatus, iobNovioStatus, iobCustomerDetail] = await Promise.all([
      this.getSbmNovioStatus(customer, appVersion),
      this.getYesNovioStatus(customer),
      this.getDcbNovioStatus(customer, appVersion),
      this.getIobNovioStatus(customer),
      IobCustomerDetail.findOneBy({ customerId: customer.id }),
    ]);

    if (Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CARDS_TAB_ROLLOUT_APP_VERSION)) {
      let deepLinkLender: { lender: LenderEnum; status: CustomerNovioCardStatus } | undefined;

      if (customer.meta?.lenderDeeplink?.isReAssignedFromDeepLink && customer.creditCardJourneyType) {
        deepLinkLender = this.getDeeplinkLenderAndStatus(
          customer,
          sbmNovioStatus,
          dcbNovioStatus,
          yesNovioStatus,
          iobNovioStatus,
        );
      }

      return UserCategoryService.getUserCategory({
        customer,
        appVersion: appVersion as string,
        sbmNovioStatus,
        yesNovioStatus,
        dcbNovioStatus,
        iobNovioStatus,
        iobCustomerDetail,
        deepLinkLender,
      });
    }

    const isEligibleForYesNovio = !!customer.meta?.isEligibleForYesNovio;
    let homeExperience: UserCategoryEnum | undefined;
    let novioCardExperience: UserCategoryEnum | undefined;

    const statuses = [sbmNovioStatus, yesNovioStatus, dcbNovioStatus, iobNovioStatus];
    const numberOfIssuedCards = statuses.filter((status) => status === CustomerNovioCardStatus.ISSUED).length;

    if (numberOfIssuedCards >= 2) {
      homeExperience = this.getCardIssuedCategoryBasedOnDate(customer, iobCustomerDetail?.cardIssuedDate as DateTime);
      novioCardExperience = homeExperience;
    } else if (numberOfIssuedCards === 1) {
      homeExperience = this.getIssuedCardUserCategory({
        sbmNovioStatus,
        dcbNovioStatus,
        iobNovioStatus,
      });
      novioCardExperience = homeExperience;
    } else if (
      Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CLOSED_STATUS_ROLLOUT_APP_VERSION) &&
      [yesNovioStatus, sbmNovioStatus, dcbNovioStatus, iobNovioStatus].includes(CustomerNovioCardStatus.CARD_CLOSED) &&
      ![yesNovioStatus, sbmNovioStatus, dcbNovioStatus, iobNovioStatus].includes(CustomerNovioCardStatus.ISSUED)
    ) {
      const closedCardExperience = this.getClosedCardUserCategory({
        customer,
        sbmNovioStatus,
        yesNovioStatus,
        dcbNovioStatus,
        iobNovioStatus,
        iobCustomerDetail,
        appVersion,
      });
      if (closedCardExperience) {
        homeExperience = closedCardExperience;
        novioCardExperience = closedCardExperience;
      }
    }
    if (!homeExperience) {
      const isReAssignedFromDeepLink = customer.meta?.lenderDeeplink?.isReAssignedFromDeepLink;
      if (isReAssignedFromDeepLink && customer.creditCardJourneyType) {
        const { lender, status: lenderStatus } = this.getDeeplinkLenderAndStatus(
          customer,
          sbmNovioStatus,
          dcbNovioStatus,
          yesNovioStatus,
          iobNovioStatus,
        );
        const customerDeepLinkJourneyExperience =
          await CustomerDeepLinkJourneyExperienceService.getCustomerDeepLinkJourneyExperience({
            lender,
            status: lenderStatus,
          });

        if (
          [LenderEnum.DCB_NOVIO, LenderEnum.SBM, LenderEnum.IOB_NOVIO].includes(lender) &&
          lenderStatus === CustomerNovioCardStatus.REJECTED &&
          Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CLOSED_STATUS_ROLLOUT_APP_VERSION)
        ) {
          const customerJourneyExperience = await CustomerJourneyExperienceService.getCustomerJourneyExperience({
            yesNovioStatus,
            sbmNovioStatus,
            dcbNovioStatus,
            iobNovioStatus,
            isEligibleForYesNovio,
          });
          homeExperience = customerJourneyExperience?.homeExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
          novioCardExperience =
            customerJourneyExperience?.novioCardExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
        } else if (customerDeepLinkJourneyExperience) {
          homeExperience = customerDeepLinkJourneyExperience.homeExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
          novioCardExperience =
            customerDeepLinkJourneyExperience.novioCardExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
        } else {
          const customerJourneyExperience = await CustomerJourneyExperienceService.getCustomerJourneyExperience({
            yesNovioStatus,
            sbmNovioStatus,
            dcbNovioStatus,
            iobNovioStatus,
            isEligibleForYesNovio,
          });

          homeExperience = customerJourneyExperience?.homeExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
          novioCardExperience =
            customerJourneyExperience?.novioCardExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
        }
      } else {
        const customerJourneyExperience = await CustomerJourneyExperienceService.getCustomerJourneyExperience({
          yesNovioStatus,
          sbmNovioStatus,
          dcbNovioStatus,
          iobNovioStatus,
          isEligibleForYesNovio,
        });

        homeExperience = customerJourneyExperience?.homeExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
        novioCardExperience = customerJourneyExperience?.novioCardExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
      }
    }

    homeExperience = homeExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
    novioCardExperience = novioCardExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;

    //TODO: remove this fallback once the rollout is done
    if (!Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CLOSED_STATUS_ROLLOUT_APP_VERSION)) {
      const oldHomeExperienceMapping: Record<string, UserCategoryEnum> = {
        [UserCategoryEnum.DCB_REJECTED_AND_SBM_NEW_USER]: UserCategoryEnum.SECURED_CARD_NEW_USER,
        [UserCategoryEnum.IOB_REJECTED_AND_SBM_NEW_USER]: UserCategoryEnum.SECURED_CARD_NEW_USER,
        [UserCategoryEnum.SBM_REJECTED_AND_DCB_NEW_USER]: UserCategoryEnum.DCB_NEW_USER,
        [UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER]: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
        [UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER]: UserCategoryEnum.SECURED_CARD_NEW_USER,
        [UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER]: UserCategoryEnum.SECURED_CARD_NEW_USER,
        [UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER]: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      };
      const originalHomeExperience = homeExperience;
      homeExperience = oldHomeExperienceMapping[originalHomeExperience] ?? homeExperience;
      novioCardExperience = oldHomeExperienceMapping[originalHomeExperience] ?? novioCardExperience;
    }

    await this.updateUserCategoryIfChanged(customer, homeExperience);

    if (
      [
        UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
        UserCategoryEnum.CARD_ISSUED_USER,
        UserCategoryEnum.DCB_CARD_ISSUED_USER,
      ].includes(homeExperience) &&
      [yesNovioStatus, sbmNovioStatus, dcbNovioStatus, iobNovioStatus].includes(CustomerNovioCardStatus.CARD_CLOSED) &&
      ![yesNovioStatus, sbmNovioStatus, dcbNovioStatus, iobNovioStatus].some((status) =>
        [
          CustomerNovioCardStatus.ISSUED,
          CustomerNovioCardStatus.INITIATED,
          CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS,
        ].includes(status),
      )
    ) {
      eligibleForUpgrade = false;
    }

    const rejectedStatusCount = [yesNovioStatus, sbmNovioStatus, dcbNovioStatus, iobNovioStatus].filter(
      (status) => status === CustomerNovioCardStatus.REJECTED,
    ).length;

    if (
      rejectedStatusCount >= 2 &&
      ![yesNovioStatus, sbmNovioStatus, dcbNovioStatus, iobNovioStatus].some((status) =>
        [
          CustomerNovioCardStatus.ISSUED,
          CustomerNovioCardStatus.INITIATED,
          CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS,
        ].includes(status),
      )
    ) {
      eligibleForUpgrade = false;
    }

    return {
      homeExperience,
      novioCardExperience,
      eligibleForUpgrade,
    };
  }

  public getClosedCardUserCategory({
    customer,
    sbmNovioStatus,
    yesNovioStatus,
    dcbNovioStatus,
    iobNovioStatus,
    iobCustomerDetail,
    appVersion,
  }: {
    customer: Customer;
    sbmNovioStatus: CustomerNovioCardStatus;
    yesNovioStatus: CustomerNovioCardStatus;
    dcbNovioStatus: CustomerNovioCardStatus;
    iobNovioStatus: CustomerNovioCardStatus;
    iobCustomerDetail: IobCustomerDetail | null;
    appVersion?: string;
  }): UserCategoryEnum | null {
    const statusByLender: Record<string, CustomerNovioCardStatus> = {
      [LenderEnum.SBM]: sbmNovioStatus,
      [LenderEnum.DCB_NOVIO]: dcbNovioStatus,
      [LenderEnum.YES]: yesNovioStatus,
      [LenderEnum.IOB_NOVIO]: iobNovioStatus,
    };

    let timestampByLender: Record<string, number> = {
      [LenderEnum.SBM]: customer.customerSbmLeadDetails?.createdAt?.toMillis() ?? 0,
      [LenderEnum.DCB_NOVIO]: customer.customerDcbLeadDetails?.createdAt?.toMillis() ?? 0,
      [LenderEnum.YES]: customer.customerYesBankLeadDetails?.createdAt?.toMillis() ?? 0,
      [LenderEnum.IOB_NOVIO]: iobCustomerDetail?.createdAt?.toMillis() ?? 0,
    };

    const isNovioCardsTabRollout = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.NOVIO_CARDS_TAB_ROLLOUT_APP_VERSION,
    );

    if (appVersion && isNovioCardsTabRollout) {
      timestampByLender = {
        [LenderEnum.SBM]: 4,
        [LenderEnum.DCB_NOVIO]: 3,
        [LenderEnum.YES]: 2,
        [LenderEnum.IOB_NOVIO]: 1,
      };
    }

    const closedLender =
      sbmNovioStatus === CustomerNovioCardStatus.CARD_CLOSED
        ? LenderEnum.SBM
        : dcbNovioStatus === CustomerNovioCardStatus.CARD_CLOSED
        ? LenderEnum.DCB_NOVIO
        : iobNovioStatus === CustomerNovioCardStatus.CARD_CLOSED
        ? LenderEnum.IOB_NOVIO
        : null;

    if (!closedLender) {
      return null;
    }

    if (
      sbmNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
      dcbNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(yesNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(iobNovioStatus)
    ) {
      return UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER;
    }

    if (
      sbmNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
      iobNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(yesNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(dcbNovioStatus)
    ) {
      return UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER;
    }

    if (
      iobNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(dcbNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(yesNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(sbmNovioStatus)
    ) {
      return UserCategoryEnum.IOB_CARD_CLOSED_AND_SBM_NEW_USER;
    }

    if (
      sbmNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(dcbNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(yesNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(iobNovioStatus)
    ) {
      return UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER;
    }

    if (
      dcbNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(sbmNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(yesNovioStatus) &&
      [CustomerNovioCardStatus.NOT_INITIATED, CustomerNovioCardStatus.NOT_ELIGIBLE].includes(iobNovioStatus)
    ) {
      return UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER;
    }

    const findLatestLender = (statuses: CustomerNovioCardStatus[]): LenderEnum | null => {
      let latestLender: LenderEnum | null = null;
      let latestTimestamp = Object.values(timestampByLender).reduce(
        (max, current) => (current > max ? current : max),
        0,
      );
      if (statuses.includes(CustomerNovioCardStatus.INITIATED)) {
        latestTimestamp = -1;
      }
      for (const lender in statusByLender) {
        if (statuses.includes(statusByLender[lender]) && timestampByLender[lender] >= latestTimestamp) {
          latestLender = lender as LenderEnum;
          latestTimestamp = timestampByLender[lender];
        }
      }
      return latestLender;
    };

    const issuedMap: Partial<Record<LenderEnum, UserCategoryEnum>> = {
      [LenderEnum.SBM]: UserCategoryEnum.CARD_ISSUED_USER,
      [LenderEnum.DCB_NOVIO]: UserCategoryEnum.DCB_CARD_ISSUED_USER,
      [LenderEnum.YES]: UserCategoryEnum.YES_BANK_CARD_ISSUED_USER,
      [LenderEnum.IOB_NOVIO]: UserCategoryEnum.IOB_CARD_ISSUED_USER,
    };

    const intermediateMap: Partial<Record<LenderEnum, UserCategoryEnum>> = {
      [LenderEnum.SBM]: UserCategoryEnum.INTERMEDIATE_USER,
      [LenderEnum.DCB_NOVIO]: UserCategoryEnum.DCB_INTERMEDIATE_USER,
      [LenderEnum.YES]: UserCategoryEnum.YES_BANK_INTERMEDIATE_USER,
      [LenderEnum.IOB_NOVIO]: UserCategoryEnum.IOB_INTERMEDIATE_USER,
    };

    const rejectedMap: Partial<Record<LenderEnum, UserCategoryEnum>> = {
      [LenderEnum.SBM]: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      [LenderEnum.DCB_NOVIO]: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      [LenderEnum.YES]: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      [LenderEnum.IOB_NOVIO]: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
    };

    const issued = findLatestLender([CustomerNovioCardStatus.ISSUED]);
    if (issued) {
      return issuedMap?.[issued] || null;
    }

    const intermediate = findLatestLender([
      CustomerNovioCardStatus.INITIATED,
      CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS,
    ]);
    if (intermediate) {
      return intermediateMap?.[intermediate] || null;
    }

    const rejected = findLatestLender([CustomerNovioCardStatus.REJECTED]);
    if (rejected) {
      if (
        rejected === LenderEnum.SBM &&
        sbmNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
        dcbNovioStatus !== CustomerNovioCardStatus.REJECTED
      ) {
        return UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER;
      }
      if (
        rejected === LenderEnum.DCB_NOVIO &&
        dcbNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
        sbmNovioStatus !== CustomerNovioCardStatus.REJECTED
      ) {
        return UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER;
      }
      return rejectedMap?.[rejected] || null;
    }

    const cardClosedMap: Partial<Record<LenderEnum, UserCategoryEnum>> = {
      [LenderEnum.SBM]: UserCategoryEnum.CARD_ISSUED_USER,
      [LenderEnum.DCB_NOVIO]: UserCategoryEnum.DCB_CARD_ISSUED_USER,
    };
    const cardClosed = findLatestLender([CustomerNovioCardStatus.CARD_CLOSED]);
    if (cardClosed) {
      if (
        cardClosed === LenderEnum.SBM &&
        sbmNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
        dcbNovioStatus !== CustomerNovioCardStatus.REJECTED
      ) {
        return UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER;
      }
      if (
        cardClosed === LenderEnum.DCB_NOVIO &&
        dcbNovioStatus === CustomerNovioCardStatus.CARD_CLOSED &&
        sbmNovioStatus !== CustomerNovioCardStatus.REJECTED
      ) {
        return UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER;
      }

      return cardClosedMap?.[cardClosed] || null;
    }

    return null;
  }

  private getDeeplinkLenderAndStatus(
    customer: Customer,
    sbmNovioStatus: CustomerNovioCardStatus,
    dcbNovioStatus: CustomerNovioCardStatus,
    yesNovioStatus: CustomerNovioCardStatus,
    iobNovioStatus: CustomerNovioCardStatus,
  ): { lender: LenderEnum; status: CustomerNovioCardStatus } {
    switch (customer.creditCardJourneyType) {
      case CreditCardJourneyTypeEnum.SBM:
        return { lender: LenderEnum.SBM, status: sbmNovioStatus };

      case CreditCardJourneyTypeEnum.DCB:
        return { lender: LenderEnum.DCB_NOVIO, status: dcbNovioStatus };

      case CreditCardJourneyTypeEnum.YES:
        return { lender: LenderEnum.YES, status: yesNovioStatus };

      case CreditCardJourneyTypeEnum.IOB:
        return { lender: LenderEnum.IOB_NOVIO, status: iobNovioStatus };

      case CreditCardJourneyTypeEnum.UNIFICATION:
        const appliedLenderViaUnification = customer.meta?.lenderDeeplink?.appliedLenderViaUnification as
          | CreditCardJourneyTypeEnum
          | undefined;
        if (appliedLenderViaUnification === CreditCardJourneyTypeEnum.SBM) {
          return { lender: LenderEnum.SBM, status: sbmNovioStatus };
        } else if (appliedLenderViaUnification === CreditCardJourneyTypeEnum.DCB) {
          return { lender: LenderEnum.DCB_NOVIO, status: dcbNovioStatus };
        }
        return { lender: LenderEnum.SBM, status: CustomerNovioCardStatus.NOT_INITIATED };

      default:
        return { lender: LenderEnum.SBM, status: sbmNovioStatus };
    }
  }

  public async getBottomNavbarData(authUser: Mobile, appVersion: string): Promise<ComponentDataValuesType[]> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const { homeExperience, novioCardExperience } = (await this.getAndUpdateUserType(customer, appVersion)) || {};
    const isNovioCardsTabRollout = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.NOVIO_CARDS_TAB_ROLLOUT_APP_VERSION,
    );

    const isYesCoBrandCardRollout = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.YES_CO_BRAND_CARD_ROLLOUT_APP_VERSION,
    );
    const userCategory = isNovioCardsTabRollout ? homeExperience : novioCardExperience;

    const navbarData: { id: ComponentDataIdEnum; order: number }[] = [
      { id: ComponentDataIdEnum.BOTTOM_NAV_BAR_HOME, order: 1 },
      { id: ComponentDataIdEnum.BOTTOM_NAV_BAR_REWARDS, order: 5 },
    ];

    // Check if customer has bureau summary (if not, customer is NTC)
    let bureauReportType = customer.bureauReportType;
    if (!bureauReportType) {
      const response = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
      bureauReportType = response?.bureauSummary ? BureauReportTypeEnum.BUREAU : BureauReportTypeEnum.NTC;
      await Customer.validateUpdate(customer.id, { bureauReportType });
    }

    if (
      bureauReportType === BureauReportTypeEnum.BUREAU ||
      Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.PERSONAL_INFO_CAPTURE_ROLLOUT_APP_VERSION)
    ) {
      navbarData.push({ id: ComponentDataIdEnum.BOTTOM_NAV_BAR_CREDIT_SCORE, order: 4 });
    }

    const hasIssuedCard = await NovioCardsService.hasAnyNovioCardIssued(customer);
    const isYesBankUser = this.isYesBankExperience(userCategory);
    // eslint-disable-next-line prefer-const
    let { hasPostFdApplication, applications } = await NovioCardsService.getHomePageNovioApplicationsWithMeta(
      customer,
      appVersion,
    );
    const isNovioCardsEligible = !hasIssuedCard && customer.meta?.isEligibleForNovioCardsSection;
    if (hasPostFdApplication && !isYesCoBrandCardRollout) {
      hasPostFdApplication =
        applications.find((application) => application.isPostFixedDeposit)?.lender !== LenderEnum.YES_NOVIO;
    }
    const shouldShowNovioCardsTab =
      isNovioCardsEligible &&
      (isYesCoBrandCardRollout || (isNovioCardsTabRollout && (!isYesBankUser || hasPostFdApplication)));

    if (shouldShowNovioCardsTab) {
      navbarData.push({
        id: ComponentDataIdEnum.BOTTOM_NAV_BAR_NOVIO_CARDS,
        order: 2,
      });
    }

    const shouldShowYesBankNovioCards =
      (isYesBankUser && !hasPostFdApplication && !isYesCoBrandCardRollout) ||
      (!isNovioCardsTabRollout && userCategory === UserCategoryEnum.NOT_ELIGIBLE_USER);

    if (shouldShowYesBankNovioCards) {
      navbarData.push({
        id: ComponentDataIdEnum.BOTTOM_NAV_BAR_YES_BANK_NOVIO_CARDS,
        order: 2,
      });
    }

    /*
    To be uncommented if bottom nav bar's UPI/DCB have to enable.
    */
    const eligibleForUpi = await CustomerService.eligibleForUpi(customer);

    if (eligibleForUpi) {
      navbarData.push({
        id: ComponentDataIdEnum.BOTTOM_NAV_BAR_UPI,
        order: 3,
      });
    }

    const navbarIds = navbarData.map((item) => item.id);
    const componentData = await ComponentDataService.getComponentsDataByIds(navbarIds);
    const keyByComponentData = _.keyBy(componentData, 'id');

    const shouldApplyHomeDarkTheme =
      this.isHomePageDarkThemeEligible(appVersion, novioCardExperience) ||
      (isNovioCardsTabRollout && hasPostFdApplication && !hasIssuedCard);

    const combinedProcessData = navbarData.map((data) => {
      const shouldApplyDarkTheme =
        (data.id === ComponentDataIdEnum.BOTTOM_NAV_BAR_HOME && shouldApplyHomeDarkTheme) ||
        (data.id === ComponentDataIdEnum.BOTTOM_NAV_BAR_REWARDS &&
          this.isHomePageDarkThemeEligible(appVersion, novioCardExperience)) ||
        data.id === ComponentDataIdEnum.BOTTOM_NAV_BAR_NOVIO_CARDS;
      data.id === ComponentDataIdEnum.BOTTOM_NAV_BAR_HOME &&
        this.isHomePageDarkThemeEligible(appVersion, novioCardExperience);

      if (shouldApplyDarkTheme) {
        (keyByComponentData[data.id]?.values ?? {}).theme = AppThemeEnum.DARK;
      }

      return {
        ...(keyByComponentData[data.id]?.values ?? {}),
        order: data.order,
      };
    });

    return _.orderBy(combinedProcessData, 'order') as unknown as ComponentDataValuesType[];
  }

  /**
   * Get bottom navbar data for discovery users (pre-registration)
   */
  public async getDiscoveryUserBottomNavbarData(): Promise<ComponentDataValuesType[]> {
    const navbarData: { id: ComponentDataIdEnum; order: number }[] = [
      { id: ComponentDataIdEnum.BOTTOM_NAV_BAR_HOME, order: 1 },
      // { id: ComponentDataIdEnum.BOTTOM_NAV_BAR_NOVIO_CARDS, order: 2 },
      { id: ComponentDataIdEnum.BOTTOM_NAV_BAR_REWARDS, order: 5 },
    ];

    const navbarIds = navbarData.map((item) => item.id);
    const componentData = await ComponentDataService.getComponentsDataByIds(navbarIds);
    const keyByComponentData = _.keyBy(componentData, 'id');

    const combinedProcessData = navbarData.map((data) => {
      const values = { ...(keyByComponentData[data.id]?.values ?? {}) };

      if (values.action?.screen) {
        if (values.action.screen === CustomerScreenEnum.CUSTOMER_DASHBOARD) {
          values.action.screen = CustomerScreenEnum.DISCOVERY_DASHBOARD;
        }
        if (values.action.screen === CustomerScreenEnum.REWARDS_SCREEN) {
          values.action.screen = CustomerScreenEnum.DISCOVERY_REWARDS_DETAILS_SCREEN;
        }

        // We have hide the multi-card tab for Discovery users. Once we enable it, we will uncomment this code.

        // if (values.action.screen === CustomerScreenEnum.NOVIO_CARDS) {
        //   values.action.screen = CustomerScreenEnum.DISCOVERY_NOVIO_CARDS_SCREEN;
        // }
      }

      // Apply dark theme for discovery users
      values.theme = AppThemeEnum.DARK;

      return {
        ...values,
        order: data.order,
      };
    });

    return _.orderBy(combinedProcessData, 'order') as unknown as ComponentDataValuesType[];
  }

  /**
   * Get screen view data for discovery users (pre-registration)
   * Shows limited UI with hidden components
   */
  public async getDiscoveryUserScreenViewData({
    screen = CustomerScreenEnum.CUSTOMER_DASHBOARD,
    appVersion,
    theme,
  }: {
    screen?: CustomerScreenEnum;
    appVersion: string;
    theme?: AppThemeEnum;
  }): Promise<ScreenViewResponseType[]> {
    const appTheme = theme || AppThemeEnum.LIGHT;
    const userCategoryType = UserCategoryEnum.DISCOVERY_USER;

    if (
      ![
        CustomerScreenEnum.DISCOVERY_DASHBOARD,
        CustomerScreenEnum.DISCOVERY_REWARDS_SCREEN,
        CustomerScreenEnum.DISCOVERY_REWARDS_DETAILS_SCREEN,
        // CustomerScreenEnum.DISCOVERY_NOVIO_CARDS_SCREEN,
      ].includes(screen)
    ) {
      screen = CustomerScreenEnum.DISCOVERY_DASHBOARD;
    }

    if (screen === CustomerScreenEnum.DISCOVERY_REWARDS_SCREEN) {
      screen = CustomerScreenEnum.REWARDS_SCREEN;
    }

    const currentUserView = await ScreenViewService.filterScreenViewByScreenAndUserCategoryIdAndTheme(
      screen,
      userCategoryType,
      null, // No customer for discovery users
      appTheme,
      appVersion,
    );
    if (!currentUserView) {
      return [];
    }
    const customerScreenViewData = currentUserView.componentDetails.data;

    const componentDataIds = this.getComponentDataIds(customerScreenViewData);
    const componentData = await ComponentDataService.getComponentsDataByIds(componentDataIds);

    // Process components with static values for discovery users
    const { processedComponents, updatedScreenViewData } = await this.processDiscoveryUserComponentData({
      componentData,
      componentDetails: customerScreenViewData,
      screen,
      appVersion,
    });

    const screenView = await this.formatAndOrderComponents(updatedScreenViewData, processedComponents, appVersion, {
      screen,
    });

    return screenView;
  }

  /**
   * Process component data for discovery users with static values
   */
  private async processDiscoveryUserComponentData({
    componentData,
    componentDetails,
    screen,
    appVersion,
  }: {
    componentData: ComponentData[];
    componentDetails: ScreenViewType[];
    screen: CustomerScreenEnum;
    appVersion?: string;
  }): Promise<{
    processedComponents: Record<ComponentDataIdEnum, ComponentData>;
    updatedScreenViewData: ScreenViewType[];
  }> {
    const processedComponents = _.keyBy(componentData, 'id') as Record<ComponentDataIdEnum, ComponentData>;

    // Handle DARK_REWARD_OFFERS / DARK_REWARD_OFFERS_CAROUSEL component types for discovery users (if present)
    const hasDarkRewardOffers = componentDetails.some(
      (component) =>
        component.componentType === ComponentTypeEnum.DARK_REWARD_OFFERS ||
        component.componentType === ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL,
    );
    if (hasDarkRewardOffers) {
      await this.processDiscoveryUserRewardOffers(processedComponents, componentDetails, appVersion);
    }

    // Handle screen-specific component processing
    if (screen === CustomerScreenEnum.DISCOVERY_REWARDS_DETAILS_SCREEN) {
      // processDiscoveryUserRewards is synchronous, no await needed
      this.processDiscoveryUserRewards(processedComponents);
      await this.processDiscoveryUserBrandRewards(processedComponents, componentDetails, appVersion);
      await this.updateRewardsTierBanner(processedComponents, appVersion);
    }

    return { processedComponents, updatedScreenViewData: componentDetails };
  }

  /**
   * Process DARK_REWARD_OFFERS / DARK_REWARD_OFFERS_CAROUSEL components for discovery users
   * Similar to updateRewardsOffers but for non-authenticated users
   */
  private async processDiscoveryUserRewardOffers(
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    componentDetails: ScreenViewType[],
    appVersion?: string,
  ): Promise<void> {
    for (const component of componentDetails) {
      if (
        component.componentType !== ComponentTypeEnum.DARK_REWARD_OFFERS &&
        component.componentType !== ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL
      ) {
        continue;
      }

      // Extract all component IDs from items
      const allComponentIds: ComponentDataIdEnum[] = [];

      component.items?.forEach((item) => {
        if (item.componentIds && Array.isArray(item.componentIds) && item.componentIds.length > 0) {
          item.componentIds.forEach((subItem: ComponentSubItemType) => {
            if (subItem?.id) {
              allComponentIds.push(subItem.id);
            }
          });
        } else if (item.id) {
          allComponentIds.push(item.id);
        }
      });

      if (allComponentIds.length === 0) {
        continue;
      }

      const customerBalance = Utils.DISCOVERY_USER_STATIC_PROMO_COINS;
      const shouldUseVoucherMasterV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);
      const pricingTier = VoucherPricingTierEnum.NON_CARDED;
      const [voucherResult, maxVoucherSaving] = await Promise.all([
        shouldUseVoucherMasterV2
          ? RewardsService.getAllV2({ customerBalance, pricingTier }).paginate(1, allComponentIds.length)
          : RewardsService.getAll({ customerBalance }).paginate(1, allComponentIds.length),
        shouldUseVoucherMasterV2
          ? VoucherMasterV2.query()
              .select(Database.raw(`MAX(${VoucherMasterV2.queryColumn('saving10K')}) as savings`))
              .where(VoucherMasterV2.columnName('isActive'), true)
              .pojo<{ savings: number }>()
              .first()
          : VoucherMaster.query()
              .select(Database.raw(`MAX(${VoucherMaster.columnName('savings')}) as savings`))
              .where(VoucherMaster.columnName('isActive'), true)
              .pojo<{ savings: number }>()
              .first(),
      ]);
      const { data } = voucherResult.toJSON();
      const voucherData = RewardsService.formatVouchersForAppVersion(data, appVersion);

      for (let index = 0; index < allComponentIds.length && index < voucherData.length; index++) {
        const componentId = allComponentIds[index];
        const itemData = processedComponents[componentId];

        if (itemData && voucherData[index]) {
          itemData.values = {
            ...voucherData[index],
            action: itemData.values.action,
          } as unknown as ComponentDataValuesType;
        }
      }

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

  /**
   * Process components for discovery user rewards details screen
   */
  private processDiscoveryUserRewards(processedComponents: Record<ComponentDataIdEnum, ComponentData>): void {
    // Override with static coins for rewards section
    const rewardsCoinInfo = processedComponents[ComponentDataIdEnum.NOVIO_COINS_SUMMARY];
    if (rewardsCoinInfo) {
      rewardsCoinInfo.values = Object.assign({}, rewardsCoinInfo.values, {
        title: `Redeem ${String(Utils.DISCOVERY_USER_STATIC_PROMO_COINS)} Coins`,
        totalCoins: Utils.DISCOVERY_USER_STATIC_PROMO_COINS,
        earnedCoins: 0,
        promotionalCoins: Utils.DISCOVERY_USER_STATIC_PROMO_COINS,
        expiryCoins: 0,
        description: 'Sign up to claim your coins!',
        expiryText: '',
      });
    }
  }

  public async updateRewardsTierBanner(
    components: Record<ComponentDataIdEnum, ComponentData>,
    appVersion?: string,
  ): Promise<void> {
    const currentComponent = components[ComponentDataIdEnum.TIER_UPGRADE_BANNER];
    if (!currentComponent) {
      return;
    }

    const tierUpgradeBanner = await RewardsService.getRewardsTierUpgradeBanner(
      VoucherPricingTierEnum.NON_CARDED,
      appVersion,
    );

    if (!tierUpgradeBanner) {
      ScreenViewService.removeComponentDataById(components, ComponentDataIdEnum.TIER_UPGRADE_BANNER);
      return;
    }

    currentComponent.values = tierUpgradeBanner;
    components[currentComponent.id] = currentComponent;
  }

  /**
   * Process BRAND_REWARDS_SECTION for discovery users with static promo coins
   * Similar to updateRewardsBrandSection but for non-authenticated users
   */
  private async processDiscoveryUserBrandRewards(
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    componentDetails: ScreenViewType[],
    appVersion?: string,
  ): Promise<void> {
    const rewardCategories = processedComponents[ComponentDataIdEnum.REWARD_CATEGORIES];
    if (!rewardCategories) {
      return;
    }

    // Use static promo coins for discovery users
    const customerBalance = Utils.DISCOVERY_USER_STATIC_PROMO_COINS;
    const shouldUseVoucherMasterV2 = VoucherPricingService.shouldUseVoucherMasterV2(appVersion);
    const pricingTier = VoucherPricingTierEnum.NON_CARDED;

    const availableVoucherCategories: { category: string; coins: number }[] = shouldUseVoucherMasterV2
      ? await VoucherMasterV2.query()
          .select([
            VoucherMasterV2.columnName('category'),
            Database.raw(`MIN(COALESCE(${VoucherMasterV2.queryColumn('coinsNonCarded')}, 0)) as coins`),
          ])
          .where(VoucherMasterV2.columnName('isActive'), true)
          .where(VoucherMasterV2.columnName('isActiveNonCarded'), true)
          .groupBy(VoucherMasterV2.columnName('category'))
          .pojo<{ category: string; coins: number }>()
      : await VoucherMaster.query()
          .select([VoucherMaster.columnName('category'), Database.raw('MIN(coins) as coins')])
          .where('isActive', true)
          .groupBy(VoucherMaster.columnName('category'))
          .pojo<{ category: string; coins: number }>();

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
            pricingTier,
            categories: categoriesList.map((category) => category.value),
          })
        : RewardsService.getAll({
            customerBalance,
            categories: categoriesList.map((category) => category.value),
          }),
      shouldUseVoucherMasterV2
        ? VoucherMasterV2.query()
            .select(Database.raw(`MAX(${VoucherMasterV2.queryColumn('saving10K')}) as savings`))
            .where(VoucherMasterV2.columnName('isActive'), true)
            .pojo<{ savings: number }>()
            .first()
        : VoucherMaster.query()
            .select(Database.raw(`MAX(${VoucherMaster.columnName('savings')}) as savings`))
            .where(VoucherMaster.columnName('isActive'), true)
            .pojo<{ savings: number }>()
            .first(),
    ]);

    const maxSavingsPercentage = maxVoucherSaving?.savings ?? 0;

    const formattedVouchers = RewardsService.formatVouchersForAppVersion(allEligibleVouchers, appVersion);

    let vouchersCount = 0;
    const MAX_VOUCHERS_PER_CATEGORY = 4;
    const vouchersWithCategories: {
      category: RewardsCategoryFilterType[number];
      vouchers: (VoucherMasterResponseType & { action: Record<string, unknown> })[];
    }[] = categoriesList.map((category) => {
      const isAll = category.value === RewardsCategoryFilterEnum.ALL;
      const isEligibleByCoins = category.value === RewardsCategoryFilterEnum.ELIGIBLE_AS_PER_NCOINS;

      const predicate = isEligibleByCoins
        ? (voucher: VoucherMasterResponseType): boolean => voucher.coins <= customerBalance
        : (voucher: VoucherMasterResponseType): boolean => String(voucher.category) === String(category.value);

      // Discovery users - redirect to signup instead of voucher details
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

      // Collect vouchers matching predicate
      const collectVouchers = (
        list: VoucherMasterResponseType[],
        pred: (item: VoucherMasterResponseType) => boolean,
        limit: number,
      ): (VoucherMasterResponseType & { action: Record<string, unknown> })[] => {
        const result: (VoucherMasterResponseType & { action: Record<string, unknown> })[] = [];
        for (const item of list) {
          if (pred(item)) {
            result.push({ ...item, action });
            if (result.length === limit) {
              break;
            }
          }
        }
        return result;
      };

      const vouchers = isAll
        ? collectVouchers(formattedVouchers, () => true, MAX_VOUCHERS_PER_CATEGORY)
        : collectVouchers(formattedVouchers, predicate, MAX_VOUCHERS_PER_CATEGORY);

      vouchersCount += vouchers.length;

      return {
        category,
        vouchers,
      };
    });

    rewardCategories.values.categories = vouchersWithCategories;
    const brandRewardsTitleTemplate =
      typeof rewardCategories.values?.title === 'string' ? rewardCategories.values.title : undefined;
    ScreenViewService.updateBrandRewardsSectionTitle(componentDetails, maxSavingsPercentage, brandRewardsTitleTemplate);

    if (vouchersCount === 0) {
      ScreenViewService.removeComponentDataById(processedComponents, ComponentDataIdEnum.REWARD_CATEGORIES);
    }
  }

  public async getCustomerScreenViewData({
    authUser,
    screen = CustomerScreenEnum.CUSTOMER_DASHBOARD,
    simBindingSignature,
    appVersion,
    theme,
  }: {
    authUser: Mobile;
    screen?: CustomerScreenEnum;
    simBindingSignature: string;
    appVersion: string;
    theme?: AppThemeEnum;
  }): Promise<ScreenViewResponseType[]> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    await this.loadCustomerDetails(customer);
    let appTheme = theme || AppThemeEnum.LIGHT;

    if (
      screen === CustomerScreenEnum.APP_SETTINGS_SCREEN &&
      appVersion &&
      Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.REFER_AND_EARN_ROLLOUT_APP_VERSION)
    ) {
      appTheme = AppThemeEnum.DARK;
    }

    const customerCoins = await RewardsService.getCustomerRewardsBalance(customer.id);
    let userCategoryType;
    let homePageNovioApplications;
    if (screen === CustomerScreenEnum.REWARDS_DETAILS_SCREEN && appTheme === AppThemeEnum.LIGHT) {
      userCategoryType = await this.getRewardsUserCategory(customer, customerCoins);
    } else {
      const userExperiences = await this.getAndUpdateUserType(customer, appVersion);
      const { currentScreen, currentUserCategoryType } = await this.getCurrentUserCategoryAndScreen(
        screen,
        userExperiences,
      );
      screen = currentScreen;
      userCategoryType =
        currentUserCategoryType === UserCategoryEnum.SECURED_CARD_NEW_USER &&
        [CustomerScreenEnum.CUSTOMER_DASHBOARD, CustomerScreenEnum.APP_SETTINGS_SCREEN].includes(screen)
          ? this.getSecuredCardUserCategory(customer, screen, currentUserCategoryType)
          : currentUserCategoryType;

      if (
        !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CLOSED_STATUS_ROLLOUT_APP_VERSION) &&
        [
          UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER,
          UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER,
          UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER,
          UserCategoryEnum.IOB_CARD_CLOSED_AND_SBM_NEW_USER,
        ].includes(userCategoryType as UserCategoryEnum)
      ) {
        const closedCardFallbackMapping: Record<string, UserCategoryEnum> = {
          [UserCategoryEnum.SBM_CARD_CLOSED_AND_DCB_NEW_USER]: UserCategoryEnum.SECURED_CARD_NEW_USER,
          [UserCategoryEnum.DCB_CARD_CLOSED_AND_SBM_NEW_USER]: UserCategoryEnum.SECURED_CARD_NEW_USER,
          [UserCategoryEnum.IOB_CARD_CLOSED_AND_SBM_NEW_USER]: UserCategoryEnum.SECURED_CARD_NEW_USER,
          [UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER]: UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
        };
        userCategoryType = closedCardFallbackMapping[userCategoryType as string] ?? userCategoryType;
      }
    }

    const isNovioCardsTabRollout = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.NOVIO_CARDS_TAB_ROLLOUT_APP_VERSION,
    );

    const isYesCoBrandCardRollout = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.YES_CO_BRAND_CARD_ROLLOUT_APP_VERSION,
    );

    if (screen === CustomerScreenEnum.CUSTOMER_DASHBOARD && isNovioCardsTabRollout) {
      const { applications, hasIssuedCard, hasPostFdApplication } =
        await NovioCardsService.getHomePageNovioApplicationsWithMeta(customer, appVersion);

      const multiApplicationUserCategory = UserCategoryService.getMultiApplicationUserCategory({
        customer,
        homeExperience: userCategoryType as UserCategoryEnum,
        hasIssuedCard,
        applications,
        hasPostFdApplication,
        isYesCoBrandCardRollout,
      });

      if (multiApplicationUserCategory) {
        userCategoryType = multiApplicationUserCategory;
        appTheme = AppThemeEnum.DARK;
        homePageNovioApplications = applications;
        if (!isYesCoBrandCardRollout) {
          homePageNovioApplications = applications.filter((application) => application.lender !== LenderEnum.YES_NOVIO);
        }
      }
    }
    if (screen === CustomerScreenEnum.REWARDS_DETAILS_SCREEN && appTheme === AppThemeEnum.DARK) {
      userCategoryType = [
        UserCategoryEnum.CARD_ISSUED_USER,
        UserCategoryEnum.DCB_CARD_ISSUED_USER,
        UserCategoryEnum.YES_BANK_CARD_ISSUED_USER,
        UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      ].includes(userCategoryType as UserCategoryEnum)
        ? RewardsUserCategoryEnum.REWARDS_CARD_ISSUED_USER
        : RewardsUserCategoryEnum.REWARDS_NON_CARD_ISSUED_USER;
    }

    const currentUserView = await ScreenViewService.filterScreenViewByScreenAndUserCategoryIdAndTheme(
      screen,
      userCategoryType,
      customer,
      appTheme,
      appVersion,
    );

    if (!currentUserView) {
      return [];
    }
    const customerScreenViewData = this.filterSbmJourneyVersionComponents(
      currentUserView.componentDetails.data,
      customer,
    );

    let componentDataIds = this.getComponentDataIds(customerScreenViewData);

    if (homePageNovioApplications && homePageNovioApplications.length >= 1) {
      componentDataIds = _.uniq([
        ...componentDataIds,
        ...ScreenViewService.getHomePageMultiApplicationComponentDataIds(homePageNovioApplications),
      ]);
    }

    const componentData = await ComponentDataService.getComponentsDataByIds(componentDataIds);
    const { processedComponents, updatedScreenViewData } = await this.processComponentData({
      userCategoryType,
      componentData,
      componentDetails: customerScreenViewData,
      customer,
      screen,
      coinsInfo: customerCoins,
      simBindingSignature,
      appVersion,
      appTheme,
    });

    const screenView = await this.formatAndOrderComponents(updatedScreenViewData, processedComponents, appVersion, {
      customer,
      screen,
      homePageNovioApplications,
    });

    const postBannerScreenView = await this.insertNotificationBanners({
      customer,
      screenView,
      userCategoryType,
      simBindingSignature,
    });

    const coinBalance = customerCoins.coins + customerCoins.promoCoins;
    const rewardTypes: ComponentTypeEnum[] = [
      ComponentTypeEnum.DARK_REWARD_OFFERS_CAROUSEL,
      ComponentTypeEnum.BRAND_REWARDS_SECTION,
    ];

    return postBannerScreenView.map((component) =>
      rewardTypes.includes(component.type as ComponentTypeEnum)
        ? {
            ...component,
            data: {
              ...component.data,
              coinBalance,
            },
          }
        : component,
    );
  }

  public async insertNotificationBanners({
    customer,
    screenView,
    userCategoryType,
    simBindingSignature,
  }: {
    customer: Customer;
    screenView: ScreenViewResponseType[];
    userCategoryType: RewardsUserCategoryEnum | UserCategoryEnum;
    simBindingSignature: string;
  }): Promise<ScreenViewResponseType[]> {
    const dynamicNudgeComponent = screenView.find((component) => component.type === ComponentTypeEnum.DYNAMIC_NUDGE);
    if (!dynamicNudgeComponent) {
      return screenView;
    }

    let appliedlender: LenderEnum = LenderEnum.CREDILIO_GILD;
    if (userCategoryType === UserCategoryEnum.DCB_CARD_ISSUED_USER) {
      appliedlender = LenderEnum.DCB_NOVIO;
    } else if (userCategoryType === UserCategoryEnum.IOB_CARD_ISSUED_USER) {
      appliedlender = LenderEnum.IOB_NOVIO;
    } else if (userCategoryType === UserCategoryEnum.YES_BANK_CARD_ISSUED_USER) {
      appliedlender = LenderEnum.YES_NOVIO;
    } else if (userCategoryType === UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER) {
      const iobCustomer = await IobCustomerDetail.findOneBy({ customerId: customer.id });
      if (customer.customerDcbLeadDetails) {
        appliedlender = LenderEnum.DCB_NOVIO;
      } else if (iobCustomer) {
        appliedlender = LenderEnum.IOB_NOVIO;
      }
    }

    const dynamicNotificationBanners = await NotificationBannerService.getEligibleBannersForCustomer(
      customer,
      appliedlender,
      simBindingSignature,
    );

    if (!dynamicNotificationBanners.length) {
      return screenView.filter((component) => component.type !== ComponentTypeEnum.DYNAMIC_NUDGE);
    }

    return screenView.map((component) => {
      if (component.type === ComponentTypeEnum.DYNAMIC_NUDGE) {
        return {
          ...component,
          data: {
            ...component.data,
            items: dynamicNotificationBanners,
          },
        };
      }
      return component;
    });
  }

  public async getScreenViewComponents(
    screen: CustomerScreenEnum,
    platform: PlatformEnum,
    mobile?: number,
  ): Promise<{ data: ScreenViewResponseType[]; success: boolean }> {
    const screenViews = await ScreenViewService.getAll();
    const currentUserView = screenViews.find((view) => view.screen === screen) as ScreenView;
    let customerScreenViewData = currentUserView?.componentDetails?.data || [];
    if (platform === PlatformEnum.WEB) {
      customerScreenViewData = customerScreenViewData.filter(
        (data) => data.componentType !== ComponentTypeEnum.APP_BAR,
      );

      if (screen === CustomerScreenEnum.NOT_ELIGIBLE_SCREEN) {
        customerScreenViewData = customerScreenViewData.filter(
          (data) => data.componentType !== ComponentTypeEnum.PRIMARY_BANNER,
        );
      }
    }

    const componentDataIds = this.getComponentDataIds(customerScreenViewData);
    const componentData = await ComponentDataService.getComponentsDataByIds(componentDataIds);

    const processedComponents = _.keyBy(componentData, 'id') as Record<ComponentDataIdEnum, ComponentData>;
    const updatedScreenViewData = currentUserView.componentDetails.data;
    const formattedComponents = await this.formatAndOrderComponents(updatedScreenViewData, processedComponents);

    if (screen === CustomerScreenEnum.NOT_ELIGIBLE_SCREEN && mobile) {
      const cardIssuedOrPostFdLenderDetails = await NovioCardsService.checkHasCardIssuedOrPostFdLender(mobile);
      if (cardIssuedOrPostFdLenderDetails.hasCardIssuedOrPostFdLender && cardIssuedOrPostFdLenderDetails.action) {
        formattedComponents.push({
          type: ComponentTypeEnum.HAS_CARD_ISSUED_OR_POST_FD_LENDER,
          order: 2,
          data: cardIssuedOrPostFdLenderDetails.action as unknown as ScreenViewResponseType['data'],
        });
      }
    }

    return { data: formattedComponents, success: true };
  }

  public async processComponentData({
    userCategoryType,
    componentData,
    componentDetails,
    customer,
    screen,
    coinsInfo,
    simBindingSignature,
    appVersion,
    appTheme,
  }: {
    userCategoryType: RewardsUserCategoryEnum | UserCategoryEnum;
    componentData: ComponentData[];
    componentDetails: ScreenViewType[];
    customer: Customer;
    screen: CustomerScreenEnum;
    coinsInfo: CustomerRewardBalanceType;
    simBindingSignature: string;
    appVersion: string;
    appTheme: AppThemeEnum;
  }): Promise<{
    processedComponents: Record<ComponentDataIdEnum, ComponentData>;
    updatedScreenViewData: ScreenViewType[];
  }> {
    const bureauReport = await BureauReportService.getBureauReportDuringInterval(customer.id);

    const processedComponents = _.keyBy(componentData, 'id') as Record<ComponentDataIdEnum, ComponentData>;
    const updatedScreenViewData = await ScreenViewService.updateCustomerScreenViewComponents(
      userCategoryType,
      processedComponents,
      componentDetails,
      customer,
      screen,
    );
    if (screen === CustomerScreenEnum.CUSTOMER_DASHBOARD) {
      ScreenViewService.updateYesHeaderBanner(processedComponents);
    }

    if (
      screen === CustomerScreenEnum.APP_SETTINGS_SCREEN &&
      !Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.PERSONAL_INFO_CAPTURE_ROLLOUT_APP_VERSION)
    ) {
      // Check if customer has bureau summary (if not, customer is NTC)
      let bureauReportType = customer.bureauReportType;
      if (!bureauReportType) {
        const response = await BureauApiService.getBureauSummary(customer.id, customer.mobile?.mobile);
        bureauReportType = response?.bureauSummary ? BureauReportTypeEnum.BUREAU : BureauReportTypeEnum.NTC;
        await Customer.validateUpdate(customer.id, { bureauReportType });
      }

      if (bureauReportType === BureauReportTypeEnum.NTC) {
        // Remove credit score section for NTC customers
        ScreenViewService.removeComponentDataById(processedComponents, ComponentDataIdEnum.MY_PROFILE_CREDIT_SCORE);
        ScreenViewService.removeComponentDataById(
          processedComponents,
          ComponentDataIdEnum.MY_PROFILE_CREDIT_SCORE_TRANSACTION_HISTORY,
        );
      }
    }

    if (screen === CustomerScreenEnum.APP_SETTINGS_SCREEN) {
      const isSpendVoucherRolloutEnabled = Utils.isAppVersionGreaterOrEqualToBaseVersion(
        appVersion,
        Utils.SPEND_VOUCHER_ROLLOUT_APP_VERSION,
      );

      if (!isSpendVoucherRolloutEnabled) {
        ScreenViewService.removeComponentDataById(
          processedComponents,
          ComponentDataIdEnum.MY_PROFILE_REDEEM_SPEND_VOUCHER,
        );
      } else {
        const isEligibleForSpendVoucher = this.isEligibleForSpendVoucher(customer);
        const customerFd = await CustomerService.getCobrandFdAmount(customer.id);
        const shouldHideSpendVoucher =
          !customerFd || customer?.customerYesBankLeadDetails?.isCardIssued || !isEligibleForSpendVoucher;

        if (shouldHideSpendVoucher) {
          ScreenViewService.removeComponentDataById(
            processedComponents,
            ComponentDataIdEnum.MY_PROFILE_REDEEM_SPEND_VOUCHER,
          );
        }
      }
    }

    ScreenViewService.updateProgressBarInfo(processedComponents, customer);

    if (customer.meta?.isEligibleForYesNovio) {
      if (customer.securedCardVariation) {
        await Customer.validateUpdate(customer.id, {
          securedCardVariation: null,
        });

        await customer.refresh();
      }
    }

    await Promise.all([
      ScreenViewService.updateNotEligibleCreditScoreDetails(processedComponents, bureauReport),
      ScreenViewService.updateRewardsTierBanner(processedComponents, customer, appVersion, simBindingSignature),
      ScreenViewService.updateNotEligibleReasonDetails(processedComponents, bureauReport, customer),
      ScreenViewService.updateYesResumeLink(processedComponents, customer),
      ScreenViewService.updateRewardsOffers(processedComponents, componentDetails, customer, coinsInfo, appVersion),
      ScreenViewService.updateProfileInfo(processedComponents, customer),
      ScreenViewService.updateRewardCoinsInfo(processedComponents, coinsInfo),
      ScreenViewService.updateCardInfo(processedComponents, customer, simBindingSignature),
      ScreenViewService.removeCardCtaIfCardClosed(processedComponents, customer),
      ScreenViewService.updateQrDetails(processedComponents, customer, appVersion),
      ScreenViewService.updateAboutDetails(processedComponents, appVersion),
      ScreenViewService.updateMonthlyRewardProgress(processedComponents, customer),
      ScreenViewService.updateRewardsCoinBreakup(processedComponents, coinsInfo, customer),
      ScreenViewService.updateRewardsCoinExpiryAndHistory(processedComponents, customer),
      ScreenViewService.updateRewardHeaderBanner(processedComponents, customer),
      ScreenViewService.updateNovioCardJourneyProgressCards(processedComponents, customer, appVersion),
      ScreenViewService.updateCustomerSecuredCardJourneyVariationScreen({
        components: processedComponents,
        componentIdsToUpdate: [ComponentDataIdEnum.APPLY_NOW_BUTTON],
        customer,
      }),
      ScreenViewService.updatePaybillInfo(processedComponents, customer, simBindingSignature),
      ScreenViewService.updateCardApprovalOrRejectionInfo(processedComponents, customer),
      ScreenViewService.updateScanQR(processedComponents, customer),
      ScreenViewService.updateAddRuPayCard(processedComponents, customer),
      ScreenViewService.updateCreditLimitUpgradeInfo(processedComponents, customer, simBindingSignature),
      ScreenViewService.updateSbmCardSetupComponent(processedComponents, customer, simBindingSignature),
      ScreenViewService.updateDcbCardSetupComponent(processedComponents, customer, simBindingSignature),
      ScreenViewService.updateIobCardSetupComponent(processedComponents, customer, simBindingSignature),
      ScreenViewService.updateYesCardSetupComponent(processedComponents, customer),
      ScreenViewService.updateRewardsBrandSection(processedComponents, customer, appVersion, updatedScreenViewData),
      ScreenViewService.updateReferEarnBannerForYes(processedComponents, customer, appTheme),
      ScreenViewService.updateOnArrivalComponent(processedComponents, customer, coinsInfo),
      ScreenViewService.updateKnowMoreRewardsSection(processedComponents, customer),
      ScreenViewService.updateNovioScoreSection(processedComponents, customer),
      ScreenViewService.updateScanAndPayShortcut(processedComponents, customer),
      ScreenViewService.updateEnableUpiShortcut(updatedScreenViewData, customer),
      ScreenViewService.updateOnArrivalFlightBookingTravelPromoEligibility(updatedScreenViewData, customer),
      ScreenViewService.updateFixedDepositBanner(processedComponents, customer),
      ScreenViewService.updateCardUpiRegistrationPopupTitle(processedComponents, customer),
    ]);
    return {
      processedComponents,
      updatedScreenViewData,
    };
  }

  private getComponentDataIds(componentDetails: ScreenViewType[]): ComponentDataIdEnum[] {
    return componentDetails.flatMap((component) => {
      if (!component?.items || !Array.isArray(component.items)) {
        return [];
      }

      return component.items.flatMap((item) => {
        if (!item) {
          return [];
        }

        if (Array.isArray(item.componentIds) && item.componentIds.length > 0) {
          return item.componentIds
            .filter((subItem: ComponentSubItemType) => !!subItem?.id)
            .map((subItem: ComponentSubItemType) => subItem.id);
        }

        return item.id ? [item.id] : [];
      });
    }) as ComponentDataIdEnum[];
  }

  private filterSbmJourneyVersionComponents(componentDetails: ScreenViewType[], customer: Customer): ScreenViewType[] {
    const sbmVersion = customer.customerSbmLeadDetails?.sbmVersion ?? customer.sbmVersion;
    const sbmJourneyVersionComponentIdPairs = this.getSbmJourneyVersionComponentIdPairs();

    const componentIdsToDrop = new Set<ComponentDataIdEnum>(
      sbmJourneyVersionComponentIdPairs.map((pair) =>
        sbmVersion === SbmVersionEnum.HEADLESS ? pair.smt : pair.headless,
      ),
    );

    return componentDetails.map((component) => {
      const componentWithResolvedAction = this.resolveSbmComponentActionScreen(component, customer);

      if (!Array.isArray(componentWithResolvedAction?.items)) {
        return componentWithResolvedAction;
      }

      const filteredItems = componentWithResolvedAction.items
        .map((item) => {
          if (!item) {
            return null;
          }

          if (Array.isArray(item.componentIds) && item.componentIds.length > 0) {
            const filteredSubItems = item.componentIds.filter(
              (subItem) => !!subItem?.id && !componentIdsToDrop.has(subItem.id),
            );

            return filteredSubItems.length > 0 ? { ...item, componentIds: filteredSubItems } : null;
          }

          if (item.id && componentIdsToDrop.has(item.id)) {
            return null;
          }

          return item;
        })
        .filter(Boolean) as ComponentItemType[];

      return {
        ...componentWithResolvedAction,
        items: filteredItems,
      };
    });
  }

  private resolveSbmComponentActionScreen(component: ScreenViewType, customer: Customer): ScreenViewType {
    const action = component?.data?.action;
    if (!action?.screen && !action?.nextScreen) {
      return component;
    }

    return {
      ...component,
      data: {
        ...component.data,
        action: {
          ...action,
          ...(action.screen
            ? { screen: SbmScreenResolver.resolveScreen(action.screen as CustomerScreenEnum, customer) }
            : {}),
          ...(action.nextScreen
            ? { nextScreen: SbmScreenResolver.resolveScreen(action.nextScreen as CustomerScreenEnum, customer) }
            : {}),
        },
      },
    };
  }

  public getSecuredCardUserCategory(
    customer: Customer,
    screen: string,
    currentUserCategoryType: UserCategoryEnum,
  ): UserCategoryEnum {
    if (screen === CustomerScreenEnum.CUSTOMER_DASHBOARD) {
      if (!customer.securedCardVariation) {
        if (customer.showDcb) {
          return UserCategoryEnum.DCB_NEW_USER;
        } else if (customer.showIob) {
          return UserCategoryEnum.IOB_NEW_USER;
        } else {
          return UserCategoryEnum.SECURED_CARD_NEW_USER;
        }
      } else {
        return UserCategoryEnum.SECURED_CARD_VARIATION;
      }
    }
    return currentUserCategoryType;
  }

  public async formatAndOrderComponents(
    userView: ScreenViewType[],
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    appVersion?: string,
    options?: {
      customer?: Customer;
      screen?: CustomerScreenEnum;
      homePageNovioApplications?: HomePageNovioApplicationType[];
    },
  ): Promise<ScreenViewResponseType[]> {
    this.removeKnowMoreButtonIfFlightBookingExists(userView);

    const componentsByType = _.keyBy(await ComponentService.getAll(), 'type');
    const mappedData = userView
      .map((viewComponent) => this.formatComponent(viewComponent, processedComponents, componentsByType, appVersion))
      .filter(Boolean) as ScreenViewResponseType[];

    let screenView = _.orderBy(mappedData, 'order');

    if (
      options?.customer &&
      options.screen === CustomerScreenEnum.CUSTOMER_DASHBOARD &&
      options.homePageNovioApplications &&
      options.homePageNovioApplications.length >= 1
    ) {
      screenView = ScreenViewService.wrapHomePageApplicationCarousels({
        screenView,
        processedComponents,
        homePageNovioApplications: options.homePageNovioApplications,
      });
    }

    // We have hide the multi-card tab for Discovery users. Once we enable it, we will uncomment this code.

    // if (options?.screen === CustomerScreenEnum.DISCOVERY_NOVIO_CARDS_SCREEN) {
    //   const carouselItems = await NovioCardsService.getDiscoveryNovioCardDetails();
    //   screenView = screenView.map((component) => {
    //     if (component.type !== ComponentTypeEnum.NOVIO_CARD_CAROUSEL) {
    //       return component;
    //     }

    //     return {
    //       ...component,
    //       data: {
    //         ...component.data,
    //         items: carouselItems,
    //       },
    //     };
    //   });
    // }

    if (options?.customer && options.screen === CustomerScreenEnum.NOVIO_CARDS) {
      screenView = await NovioCardsService.hydrateScreenViewResponse({
        screenView,
        customer: options.customer,
        appVersion,
      });
    }

    return screenView;
  }

  private formatComponent(
    viewComponent: ScreenViewType,
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    componentsByType: Record<string, Component>,
    appVersion?: string,
  ): ScreenViewResponseType | null {
    try {
      if (!viewComponent || !viewComponent.componentType) {
        return null;
      }

      const componentDetails = componentsByType[viewComponent.componentType];
      if (!componentDetails) {
        return null;
      }

      const items = this.buildComponentItems(viewComponent, processedComponents, appVersion);
      if (!items.length && !this.shouldRenderWithoutItems(viewComponent.componentType)) {
        return null;
      }

      return {
        type: componentDetails.type,
        order: viewComponent.order,
        data: this.buildComponentData(viewComponent, componentDetails, items, processedComponents),
      } as ScreenViewResponseType;
    } catch (error) {
      return null;
    }
  }

  private shouldRenderWithoutItems(componentType: ComponentTypeEnum): boolean {
    return [
      ComponentTypeEnum.DYNAMIC_NUDGE,
      ComponentTypeEnum.ENABLE_UPI_SHORTCUT,
      ComponentTypeEnum.NOVIO_CARD_CAROUSEL,
      ComponentTypeEnum.NOVIO_CARDS_HEADER,
      ComponentTypeEnum.SBM_JOURNEY_PROGRESS_VIEW,
    ].includes(componentType);
  }

  private removeKnowMoreButtonIfFlightBookingExists(userView: ScreenViewType[]): void {
    const hasOnArrivalFlightBooking = userView.some(
      (viewComponent) => viewComponent.componentType === ComponentTypeEnum.ON_ARRIVAL_FLIGHT_BOOKING,
    );

    if (!hasOnArrivalFlightBooking) {
      return;
    }

    const rewardsBenefitsComponent = userView.find(
      (viewComponent) => viewComponent.componentType === ComponentTypeEnum.REWARDS_BENEFITS,
    );

    if (rewardsBenefitsComponent?.items) {
      rewardsBenefitsComponent.items = rewardsBenefitsComponent.items
        .map((item) => {
          if (item?.subComponentType === 'CTA_SECTION' && item?.componentIds) {
            item.componentIds = item.componentIds.filter(
              (subItem: ComponentSubItemType) => subItem?.id !== ComponentDataIdEnum.KNOW_MORE_BUTTON,
            );
            return item.componentIds.length > 0 ? item : null;
          }
          return item;
        })
        .filter(Boolean) as ComponentItemType[];
    }
  }

  private buildComponentItems(
    viewComponent: ScreenViewType,
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
    appVersion?: string,
  ): ComponentData[] {
    if (!viewComponent.items || !Array.isArray(viewComponent.items)) {
      return [];
    }

    return viewComponent.items
      .map((item) => {
        if (!item) {
          return null;
        }

        // New nested format with componentIds
        if (item.componentIds && Array.isArray(item.componentIds) && item.componentIds.length > 0) {
          const nestedItems = item.componentIds
            .map((subItem: ComponentSubItemType) => {
              if (!subItem || !subItem.id) {
                return null;
              }
              const componentData = processedComponents[subItem.id];
              if (!componentData || !componentData.values) {
                return null;
              }
              const values = this.transformComponentModeField({ ...componentData.values }, appVersion);
              return { ...values, order: subItem.order };
            })
            .filter(Boolean);

          if (viewComponent.componentType === ComponentTypeEnum.MULTI_CARD_DETAILS) {
            const [cardDetails, ...billAndQrSection] = nestedItems;
            return {
              cardDetails: cardDetails ?? null,
              billAndQrSection: billAndQrSection.map((section) => {
                const cardType = (cardDetails as Record<string, unknown> | undefined)?.cardType;
                const typedSection = section as Record<string, unknown>;
                return {
                  ...typedSection,
                  cardType,
                  action: { ...(typedSection.action as Record<string, unknown>), cardType },
                };
              }),
              order: item.order,
              subComponentType: item.subComponentType,
            };
          }

          // Return the nested items as a grouped object with the parent order and type
          return {
            components: nestedItems,
            order: item.order,
            subComponentType: item.subComponentType,
          };
        }
        // Old format - backward compatibility
        else if (item.id) {
          const componentData = processedComponents[item.id];
          if (!componentData || !componentData.values) {
            return null;
          }
          const values = this.transformComponentModeField({ ...componentData.values }, appVersion);
          return { ...values, order: item.order };
        }
        return null;
      })
      .filter(Boolean) as unknown as ComponentData[];
  }

  private transformComponentModeField(values: ComponentDataValuesType, appVersion?: string): Record<string, unknown> {
    if (!Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.COMPONENT_MODE_TRANSFORMATION_APP_VERSION)) {
      return values;
    }

    const modeMapping: Record<string, string> = {
      PAY_CONTACT: 'SEND_MONEY',
      GENERATE_QR_CODE: 'QR_CODE',
      ADD_CREDIT_CARD: 'ADD_CREDIT_CARD',
    };

    if (values?.action?.mode && typeof values.action.mode === 'string' && modeMapping[values.action.mode]) {
      values.action.mode = modeMapping[values.action.mode];
    }

    return values;
  }

  private buildComponentData(
    viewComponent: ScreenViewType,
    componentDetails: Component,
    items: ComponentData[],
    processedComponents: Record<ComponentDataIdEnum, ComponentData>,
  ): ScreenViewDataType {
    const isAppBar = [
      ComponentTypeEnum.APP_BAR,
      ComponentTypeEnum.MY_PROFILE_APP_BAR,
      ComponentTypeEnum.REWARDS_APP_BAR,
    ].includes(viewComponent.componentType);

    return {
      // Base properties
      ..._.omit(componentDetails.data, ['action', 'properties']),
      ..._.omit(viewComponent.data, ['action', 'properties']),

      // Merged properties
      ...this.mergeProperties(componentDetails, viewComponent),

      // Action data
      ...this.getActionData(componentDetails, viewComponent),

      // Component-specific data
      ...(isAppBar
        ? ScreenViewService.getAppBarDetails(viewComponent, processedComponents)
        : { items: _.orderBy(items, 'order') }),
    } as ScreenViewDataType;
  }

  private mergeProperties(componentDetails: Component, viewComponent: ScreenViewType): Record<string, unknown> {
    const baseProps = componentDetails.data?.properties ?? {};
    const viewProps = viewComponent.data?.properties ?? {};
    return { ...baseProps, ...viewProps } as Record<string, unknown>;
  }

  private getActionData(componentDetails: Component, viewComponent: ScreenViewType): { action?: ComponentActionType } {
    const action = viewComponent.data?.action ?? componentDetails.data?.action ?? {};

    return _.isEmpty(action) ? {} : { action };
  }

  private async loadCustomerDetails(customer: Customer): Promise<void> {
    const loadPromises: Promise<void>[] = [];

    if (!customer.customerSbmLeadDetails) {
      loadPromises.push(customer.load('customerSbmLeadDetails'));
    }
    if (!customer.mobile) {
      loadPromises.push(customer.load('mobile'));
    }

    if (!customer.customerSbmSummary) {
      loadPromises.push(customer.load('customerSbmSummary'));
    }
    if (!customer.customerYesBankLeadDetails) {
      loadPromises.push(customer.load('customerYesBankLeadDetails'));
    }

    if (!customer.customerIobNovioLeadDetails) {
      loadPromises.push(customer.load('customerIobNovioLeadDetails'));
    }

    if (!customer.customerDcbLeadDetails) {
      loadPromises.push(customer.load('customerDcbLeadDetails'));
    }

    if (!customer.customerDcbSummary) {
      loadPromises.push(customer.load('customerDcbSummary'));
    }

    await Promise.all(loadPromises);
  }

  private async updateUserCategoryIfChanged(customer: Customer, newUserCategory: UserCategoryEnum): Promise<void> {
    const existingUserCategory = customer.meta?.userCategory;

    if (existingUserCategory !== newUserCategory) {
      const meta = { ...customer.meta, userCategory: newUserCategory };
      await Customer.validateUpdate(customer.id, { meta });
    }
  }

  private isEligibleForSpendVoucher(customer: Customer): boolean {
    const earliestSecuredCardIssuedAt = this.getEarliestSecuredCardIssuedAtTimestamp(customer);

    if (earliestSecuredCardIssuedAt === null) {
      return false;
    }

    return (
      earliestSecuredCardIssuedAt >= SPEND_VOUCHER_ELIGIBILITY_WINDOW_START_TS &&
      earliestSecuredCardIssuedAt < SPEND_VOUCHER_ELIGIBILITY_WINDOW_END_TS
    );
  }

  private getEarliestSecuredCardIssuedAtTimestamp(customer: Customer): number | null {
    const securedCardIssuedDates = [
      customer.customerSbmLeadDetails?.cardIssuedDate,
      customer.customerDcbLeadDetails?.cardIssuedDate,
      customer.customerIobNovioLeadDetails?.cardIssuedDate,
    ];

    const issuedTimestamps = securedCardIssuedDates.reduce((timestamps: number[], date) => {
      const parsedDate = Utils.parseDateTime(date);
      if (parsedDate?.isValid) {
        timestamps.push(parsedDate.toMillis());
      }

      return timestamps;
    }, []);

    if (!issuedTimestamps.length) {
      return null;
    }

    return Math.min(...issuedTimestamps);
  }

  private getIssuedCardUserCategory({
    sbmNovioStatus,
    dcbNovioStatus,
    iobNovioStatus,
  }: {
    sbmNovioStatus: CustomerNovioCardStatus;
    dcbNovioStatus: CustomerNovioCardStatus;
    iobNovioStatus: CustomerNovioCardStatus;
  }): UserCategoryEnum {
    if (sbmNovioStatus === CustomerNovioCardStatus.ISSUED) {
      return UserCategoryEnum.CARD_ISSUED_USER;
    }
    if (dcbNovioStatus === CustomerNovioCardStatus.ISSUED) {
      return UserCategoryEnum.DCB_CARD_ISSUED_USER;
    }
    if (iobNovioStatus === CustomerNovioCardStatus.ISSUED) {
      return UserCategoryEnum.IOB_CARD_ISSUED_USER;
    }

    return UserCategoryEnum.YES_BANK_CARD_ISSUED_USER;
  }

  private getCardIssuedCategoryBasedOnDate(customer: Customer, iobCardDate?: DateTime | string): UserCategoryEnum {
    const issuedDates = [
      {
        type: UserCategoryEnum.YES_BANK_CARD_ISSUED_USER,
        date: customer.customerYesBankLeadDetails?.cardActivationDate,
      },
      {
        type: UserCategoryEnum.CARD_ISSUED_USER,
        date: customer.customerSbmLeadDetails?.cardIssuedDate,
      },
      {
        type: UserCategoryEnum.DCB_CARD_ISSUED_USER,
        date: customer.customerDcbLeadDetails?.cardIssuedDate,
      },
      { type: UserCategoryEnum.IOB_CARD_ISSUED_USER, date: iobCardDate },
    ].filter((item) => !!item.date);

    if (issuedDates.length === 0) {
      return UserCategoryEnum.YES_BANK_CARD_ISSUED_USER;
    }

    const earliest = issuedDates.sort(
      (a, b) => Utils.formatDate(a.date as string).toMillis() - Utils.formatDate(b.date as string).toMillis(),
    )[0];
    return earliest.type;
  }

  public async getSbmNovioStatus(customer: Customer, appVersion?: string): Promise<CustomerNovioCardStatus> {
    if (
      customer.customerSbmSummary?.cardClosed &&
      appVersion &&
      Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CLOSED_STATUS_ROLLOUT_APP_VERSION)
    ) {
      return CustomerNovioCardStatus.CARD_CLOSED;
    }

    if (customer?.customerSbmLeadDetails?.cardIssued) {
      return CustomerNovioCardStatus.ISSUED;
    } else if (
      [
        CredilioGildStatusEnum.KYC_STAGE,
        CredilioGildStatusEnum.REGISTRATION,
        CredilioGildStatusEnum.CARD_SETUP,
      ].includes(customer.customerSbmLeadDetails?.status) &&
      [
        CredilioGildSubStatusEnum.VKYC_CALL_COMPLETED_BY_CUSTOMER,
        CredilioGildSubStatusEnum.VKYC_SUCCESSFUL,
        CredilioGildSubStatusEnum.VKYC_SUCCESSFUL_AWAITING_ACCOUNT_CREATION,
        CredilioGildSubStatusEnum.VKYC_COMPLETED_VKYC_AGENT_APPROVAL_PENDING,
        CredilioGildSubStatusEnum.VKYC_AGENT_SUCCESS_AUDITOR_APPROVAL_PENDING,
        CredilioGildSubStatusEnum.VKYC_SUCCESSFUL_ACCOUNT_CREATION_PENDING,
        CredilioGildSubStatusEnum.FD_CREATED_CARD_ISSUANCE_PENDING,
        CredilioGildSubStatusEnum.VISA_MIGRATION_STARTED,
        CredilioGildSubStatusEnum.VISA_CARD_BLOCKED,
        CredilioGildSubStatusEnum.VISA_CARD_CLOSED,
        CredilioGildSubStatusEnum.RUPAY_CARD_SETUP,
      ].includes(customer.customerSbmLeadDetails?.subStatus as CredilioGildSubStatusEnum)
    ) {
      return CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS;
    } else if (customer.customerSbmLeadDetails?.status === CredilioGildStatusEnum.CARD_SETUP) {
      return CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS;
    } else if (
      customer.customerSbmSummary?.isPermanentRejected ||
      customer?.customerSbmLeadDetails?.status === CredilioGildStatusEnum.APPLICATION_REJECTED ||
      (await this.getSbmIsRejected(customer))
    ) {
      return CustomerNovioCardStatus.REJECTED;
    } else if (
      customer.customerSbmLeadDetails &&
      customer.customerSbmLeadDetails.status !== CredilioGildStatusEnum.LEAD_EXPIRED
    ) {
      return CustomerNovioCardStatus.INITIATED;
    } else {
      return CustomerNovioCardStatus.NOT_INITIATED;
    }
  }

  public getYesNovioStatus(customer: Customer): CustomerNovioCardStatus {
    if (customer?.customerYesBankLeadDetails?.status === YesCustomerStatusEnum.REJECTED) {
      return CustomerNovioCardStatus.REJECTED;
    } else if (customer?.customerYesBankLeadDetails?.status === YesCustomerStatusEnum.CARD_ISSUED) {
      return CustomerNovioCardStatus.ISSUED;
    } else if (
      customer.customerYesBankLeadDetails &&
      customer.customerYesBankLeadDetails.status !== YesCustomerStatusEnum.LEAD_EXPIRED
    ) {
      return CustomerNovioCardStatus.INITIATED;
    } else {
      return CustomerNovioCardStatus.NOT_INITIATED;
    }
  }

  public async getSbmIsRejected(customer: Customer): Promise<boolean> {
    const isRejected = await SbmCustomerOnboardingSummary.query()
      .pojo<CountType>()
      .where(SbmCustomerOnboardingSummary.queryColumn('customerId'), customer.id)
      .andWhere(SbmCustomerOnboardingSummary.queryColumn('isPermanentRejected'), true)
      .count('* as count')
      .first();

    return !!(isRejected && isRejected.count > 0);
  }

  public async getDcbIsRejected(customer: Customer): Promise<boolean> {
    const isRejected = await DcbCustomerOnboardingSummary.query()
      .pojo<CountType>()
      .where(DcbCustomerOnboardingSummary.queryColumn('customerId'), customer.id)
      .andWhere(DcbCustomerOnboardingSummary.queryColumn('isPermanentRejected'), true)
      .count('* as count')
      .first();

    return !!(isRejected && isRejected.count > 0);
  }

  public async getDcbNovioStatus(customer: Customer, appVersion?: string): Promise<CustomerNovioCardStatus> {
    if (
      customer.customerDcbSummary?.cardClosed &&
      appVersion &&
      Utils.isAppVersionGreaterOrEqualToBaseVersion(appVersion, Utils.NOVIO_CLOSED_STATUS_ROLLOUT_APP_VERSION)
    ) {
      return CustomerNovioCardStatus.CARD_CLOSED;
    } else if (customer?.customerDcbLeadDetails?.cardIssued) {
      return CustomerNovioCardStatus.ISSUED;
    } else if (
      customer.customerDcbLeadDetails?.status === DcbCustomerStatusEnum.KYC_STAGE &&
      [
        DcbCustomerSubStatusEnum.VKYC_CALL_COMPLETED_BY_CUSTOMER,
        DcbCustomerSubStatusEnum.VKYC_SUCCESSFUL,
        DcbCustomerSubStatusEnum.VKYC_SUCCESSFUL_AWAITING_ACCOUNT_CREATION,
        DcbCustomerSubStatusEnum.VKYC_COMPLETED_VKYC_AGENT_APPROVAL_PENDING,
        DcbCustomerSubStatusEnum.VKYC_AGENT_SUCCESS_AUDITOR_APPROVAL_PENDING,
        DcbCustomerSubStatusEnum.VKYC_SUCCESSFUL_ACCOUNT_CREATION_PENDING,
        DcbCustomerSubStatusEnum.FD_CREATED_CARD_ISSUANCE_PENDING,
      ].includes(customer.customerDcbLeadDetails?.subStatus as DcbCustomerSubStatusEnum)
    ) {
      return CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS;
    } else if (customer.customerDcbLeadDetails?.status === DcbCustomerStatusEnum.CARD_SETUP) {
      return CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS;
    } else if (
      customer.customerDcbSummary?.isPermanentRejected ||
      customer.customerDcbLeadDetails?.status === DcbCustomerStatusEnum.APPLICATION_REJECTED ||
      (await this.getDcbIsRejected(customer))
    ) {
      return CustomerNovioCardStatus.REJECTED;
    } else if (
      customer.customerDcbLeadDetails &&
      customer.customerDcbLeadDetails.status !== DcbCustomerStatusEnum.LEAD_EXPIRED
    ) {
      return CustomerNovioCardStatus.INITIATED;
    } else {
      return CustomerNovioCardStatus.NOT_INITIATED;
    }
  }

  public async getIobNovioStatus(customer: Customer): Promise<CustomerNovioCardStatus> {
    const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: customer.id });

    if (!iobCustomerDetail) {
      return CustomerNovioCardStatus.NOT_INITIATED;
    } else if (iobCustomerDetail.status === IobStatusEnum.APPLICATION_REJECTED) {
      return CustomerNovioCardStatus.REJECTED;
    } else if (iobCustomerDetail?.cardClosed) {
      return CustomerNovioCardStatus.CARD_CLOSED;
    } else if (iobCustomerDetail.status === IobStatusEnum.CARD_ISSUED) {
      return CustomerNovioCardStatus.ISSUED;
    } else if (iobCustomerDetail.status === IobStatusEnum.APPLICATION_SUBMITTED) {
      return CustomerNovioCardStatus.VKYC_APPROVAL_IN_PROGRESS;
    } else {
      return CustomerNovioCardStatus.INITIATED;
    }
  }

  private async getCurrentUserCategoryAndScreen(
    screen: CustomerScreenEnum,
    experiences: UserExperienceType,
  ): Promise<{ currentScreen: CustomerScreenEnum; currentUserCategoryType: UserCategoryEnum }> {
    const { novioCardExperience, homeExperience } = experiences;
    let userCategoryType;
    if (screen === CustomerScreenEnum.CUSTOMER_DASHBOARD) {
      userCategoryType = homeExperience;
    } else if (screen === CustomerScreenEnum.YES_NOVIO) {
      userCategoryType = novioCardExperience;
      if (novioCardExperience === UserCategoryEnum.NOT_ELIGIBLE_USER) {
        screen = CustomerScreenEnum.NOT_ELIGIBLE_SCREEN;
      }
    } else if (screen === CustomerScreenEnum.NOVIO_CARDS) {
      userCategoryType = UserCategoryEnum.SECURED_CARD_NEW_USER;
    }
    return {
      currentUserCategoryType: userCategoryType ?? homeExperience,
      currentScreen: screen,
    };
  }

  private isHomePageDarkThemeEligible(appVersion: string, userCategory: UserCategoryEnum): boolean {
    const isAppVersionEligible = Utils.isAppVersionGreaterOrEqualToBaseVersion(
      appVersion,
      Utils.YES_CO_BRAND_CARD_ROLLOUT_APP_VERSION,
    );

    if (isAppVersionEligible) {
      return true;
    }

    return !this.isYesBankExperience(userCategory);
  }

  private isYesBankExperience(userCategory?: UserCategoryEnum): boolean {
    return [
      UserCategoryEnum.YES_BANK_NEW_USER,
      UserCategoryEnum.YES_BANK_INTERMEDIATE_USER,
      UserCategoryEnum.YES_BANK_CARD_ISSUED_USER,
    ].includes(userCategory as UserCategoryEnum);
  }

  public async getCardActivationScreen(
    authUser: Mobile,
    simBindingSignature: string,
  ): Promise<{
    screen: CustomerScreenEnum | null;
    action?: {
      screen?: CustomerScreenEnum;
      target: OfferBannerTargetEnum;
    };
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const [, , , , iobCustomerDetail] = await Promise.all([
      customer.load('customerSbmLeadDetails'),
      customer.load('customerDcbLeadDetails'),
      customer.load('customerSbmSummary', (query) => {
        query.select('virtualCardActivated');
        query.select('cardClosed');
      }),
      customer.load('customerDcbSummary', (query) => {
        query.select('virtualCardActivated');
        query.select('cardClosed');
      }),
      IobCustomerDetail.findOneBy({ customerId: customer.id }),
    ]);

    if (
      customer.customerSbmLeadDetails?.cardIssued &&
      customer.customerSbmSummary &&
      !customer.customerSbmSummary.cardClosed &&
      !customer.customerSbmSummary.virtualCardActivated
    ) {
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

      return {
        screen: CustomerScreenEnum.SBM_CARD_SETUP_SCREEN,
        action: {
          screen: screenAndAction.targetScreen,
          target: screenAndAction.target,
        },
      };
    }

    if (
      customer.customerDcbLeadDetails?.cardIssued &&
      customer?.customerDcbSummary &&
      !customer.customerDcbSummary.cardClosed &&
      !customer.customerDcbSummary.virtualCardActivated
    ) {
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

      return {
        screen: CustomerScreenEnum.DCB_CARD_SETUP_SCREEN,
        action: {
          screen: screenAndAction.targetScreen,
          target: screenAndAction.target,
        },
      };
    }

    if (iobCustomerDetail?.cardIssued && !iobCustomerDetail.virtualCardActivated) {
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

      return {
        screen: CustomerScreenEnum.IOB_CARD_SETUP_SCREEN,
        action: {
          screen: screenAndAction.targetScreen,
          target: screenAndAction.target,
        },
      };
    }

    return { screen: null };
  }

  public async getSecuredCardDetailsViewByFd({ fdAmount }: { fdAmount: number }): Promise<ScreenViewResponseType[]> {
    let screen = CustomerScreenEnum.SECURED_CARD_VARIATION_A_SELECTION_SCREEN_ONE;

    if (fdAmount === SecuredCreditCardVariantDepositAmount.BASIC) {
      screen = CustomerScreenEnum.SECURED_CARD_VARIATION_A_SELECTION_SCREEN_ONE;
    } else if (fdAmount === SecuredCreditCardVariantDepositAmount.PREMIUM) {
      screen = CustomerScreenEnum.SECURED_CARD_VARIATION_A_SELECTION_SCREEN_TWO;
    } else if (fdAmount === SecuredCreditCardVariantDepositAmount.ELITE) {
      screen = CustomerScreenEnum.SECURED_CARD_VARIATION_A_SELECTION_SCREEN_THREE;
    }

    const component = await this.getScreenViewComponents(screen, PlatformEnum.APP);
    return component?.data;
  }

  public async handleSecuredCardDeeplinkJourney(
    authUser: Mobile,
    variation: SecuredCardVariationEnum,
  ): Promise<{ screen: CustomerScreenEnum }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    await customer.load('customerSbmLeadDetails');
    await customer.load('customerDcbLeadDetails');
    await customer.load('customerYesBankLeadDetails');
    const iobCustomerDetail = await IobCustomerDetail.findBy('customerId', customer.id);

    const hasExistingLead =
      customer.customerSbmLeadDetails ||
      customer.customerDcbLeadDetails ||
      customer.customerYesBankLeadDetails ||
      iobCustomerDetail;
    const isEligibleForYesNovio = customer.meta?.isEligibleForYesNovio;

    if (hasExistingLead || isEligibleForYesNovio) {
      return { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD };
    }

    if (customer.securedCardVariation !== variation) {
      await Customer.updateOneBy(
        { id: customer.id },
        {
          securedCardVariation: variation,
        },
      );
    }

    return {
      screen:
        variation === SecuredCardVariationEnum.BENEFIT_VARIATION_A
          ? CustomerScreenEnum.SECURED_CARDS_BUILD_YOUR_FD_SCREEN
          : CustomerScreenEnum.SECURED_CARDS_CHOOSE_YOUR_CARD_SCREEN,
    };
  }
}

export default new CustomerScreenViewService();
