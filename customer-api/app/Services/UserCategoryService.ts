import Customer from 'App/Models/Customer';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import CustomerService from 'App/Services/CustomerService';
import NovioCardsService from 'App/Services/NovioCardsService';
import Utils from 'App/Utils/Utils';
import {
  activeJourneyStatuses,
  crossLenderOverrideMap,
  idleLenderStatuses,
  LenderStatusDateField,
  lenderTierOrder,
  lenderUserCategoryByStatus,
} from 'Contracts/constants/UserCategory';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { LenderEnum } from 'Contracts/enums/Lender';
import { HomePageApplicationTypeEnum } from 'Contracts/enums/NovioCards';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';
import { YesCustomerStatusEnum } from 'Contracts/enums/YesBankEnum';
import { HomePageNovioApplicationType } from 'Contracts/types/NovioCards';
import { DateTime } from 'luxon';

export type UserExperienceType = {
  homeExperience: UserCategoryEnum;
  novioCardExperience: UserCategoryEnum;
  eligibleForUpgrade: boolean;
};

export type LenderStatusType = {
  lender: LenderEnum;
  status: CustomerNovioCardStatus;
  issuedAt?: DateTime | Date | string | null;
  rejectedAt?: DateTime | Date | string | null;
  cardClosedAt?: DateTime | Date | string | null;
};

export type DeepLinkLenderType = {
  lender: LenderEnum;
  status: CustomerNovioCardStatus;
};

export type GetUserCategoryParamsType = {
  customer: Customer;
  appVersion: string;
  sbmNovioStatus: CustomerNovioCardStatus;
  yesNovioStatus: CustomerNovioCardStatus;
  dcbNovioStatus: CustomerNovioCardStatus;
  iobNovioStatus: CustomerNovioCardStatus;
  iobCustomerDetail: IobCustomerDetail | null;
  deepLinkLender?: DeepLinkLenderType;
};

class UserCategoryService {
  public async getUserCategory({
    customer,
    appVersion,
    sbmNovioStatus,
    yesNovioStatus,
    dcbNovioStatus,
    iobNovioStatus,
    iobCustomerDetail,
    deepLinkLender,
  }: GetUserCategoryParamsType): Promise<UserExperienceType> {
    await CustomerService.loadCustomerDetails(customer);

    const isEligibleForYesNovio = !!customer.meta?.isEligibleForYesNovio;
    const effectiveYesNovioStatus =
      customer.customerYesBankLeadDetails?.status === YesCustomerStatusEnum.LEAD_EXPIRED
        ? CustomerNovioCardStatus.REJECTED
        : yesNovioStatus;

    const lenderStatuses: LenderStatusType[] = [
      ...(isEligibleForYesNovio
        ? [
            {
              lender: LenderEnum.YES_NOVIO,
              status: effectiveYesNovioStatus,
              ...this.getLenderDateFields(LenderEnum.YES_NOVIO, customer, iobCustomerDetail),
            },
          ]
        : []),
      {
        lender: LenderEnum.SBM,
        status: sbmNovioStatus,
        ...this.getLenderDateFields(LenderEnum.SBM, customer, iobCustomerDetail),
      },
      {
        lender: LenderEnum.DCB_NOVIO,
        status: dcbNovioStatus,
        ...this.getLenderDateFields(LenderEnum.DCB_NOVIO, customer, iobCustomerDetail),
      },
      {
        lender: LenderEnum.IOB_NOVIO,
        status: iobNovioStatus,
        ...this.getLenderDateFields(LenderEnum.IOB_NOVIO, customer, iobCustomerDetail),
      },
    ];

    const { applications, hasIssuedCard } = await NovioCardsService.getHomePageNovioApplicationsWithMeta(
      customer,
      appVersion,
    );

    const homeExperience =
      this.getPostFdUserCategory(applications, hasIssuedCard, lenderStatuses) ??
      this.getDeepLinkUserCategory(deepLinkLender, hasIssuedCard) ??
      this.getYesBankEligibleUserCategory({
        isEligibleForYesNovio,
        yesNovioStatus: effectiveYesNovioStatus,
        hasIssuedCard,
        sbmNovioStatus,
        dcbNovioStatus,
        iobNovioStatus,
      }) ??
      this.getHomeUserCategory(lenderStatuses);

    const novioCardExperience = this.getNovioCardUserCategory({
      homeExperience,
      yesNovioStatus: effectiveYesNovioStatus,
    });

    const eligibleForUpgrade = this.getEligibleForUpgrade(homeExperience, lenderStatuses);

    await this.updateUserCategoryIfChanged(customer, homeExperience);

    return {
      homeExperience,
      novioCardExperience,
      eligibleForUpgrade,
    };
  }

  public getUserCategoryForLenderStatus(lender: LenderEnum, status: CustomerNovioCardStatus): UserCategoryEnum {
    const novioLender = this.normalizeNovioLender(lender);
    if (!novioLender) {
      return UserCategoryEnum.SECURED_CARD_NEW_USER;
    }

    return lenderUserCategoryByStatus[novioLender]?.[status]?.homeExperience ?? UserCategoryEnum.SECURED_CARD_NEW_USER;
  }

  public getHomeUserCategory(lenderStatuses: LenderStatusType[]): UserCategoryEnum {
    if (!lenderStatuses.length) {
      return UserCategoryEnum.SECURED_CARD_NEW_USER;
    }

    const validLenderStatuses = lenderStatuses.filter(
      ({ lender, status }) => !!lenderUserCategoryByStatus[lender]?.[status],
    );

    if (!validLenderStatuses.length) {
      return UserCategoryEnum.SECURED_CARD_NEW_USER;
    }

    const sortedLenderStatuses = [...validLenderStatuses].sort((left, right) => {
      const leftPriority = lenderUserCategoryByStatus[left.lender]?.[left.status]?.priority ?? 0;
      const rightPriority = lenderUserCategoryByStatus[right.lender]?.[right.status]?.priority ?? 0;
      if (rightPriority !== leftPriority) {
        return rightPriority - leftPriority;
      }

      const leftSortCol = this.getStatusDate(left);
      const rightSortCol = this.getStatusDate(right);
      if (rightSortCol !== leftSortCol) {
        const shouldPreferEarliestIssuedDate =
          left.status === CustomerNovioCardStatus.ISSUED && right.status === CustomerNovioCardStatus.ISSUED;
        return shouldPreferEarliestIssuedDate ? leftSortCol - rightSortCol : rightSortCol - leftSortCol;
      }

      return (lenderTierOrder[right.lender] ?? 0) - (lenderTierOrder[left.lender] ?? 0);
    });

    const winner = sortedLenderStatuses[0];
    if (!winner) {
      return UserCategoryEnum.SECURED_CARD_NEW_USER;
    }

    const winnerData = lenderUserCategoryByStatus[winner.lender]?.[winner.status];
    if (!winnerData) {
      return UserCategoryEnum.SECURED_CARD_NEW_USER;
    }

    if (sortedLenderStatuses.length === 1) {
      return winnerData.homeExperience;
    }

    const rejectedCount = sortedLenderStatuses.filter(
      ({ status }) => status === CustomerNovioCardStatus.REJECTED,
    ).length;

    const cardClosedCount = sortedLenderStatuses.filter(
      ({ status }) => status === CustomerNovioCardStatus.CARD_CLOSED,
    ).length;

    if (rejectedCount + cardClosedCount === sortedLenderStatuses.length) {
      return cardClosedCount > rejectedCount
        ? UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_CARD_CLOSED_USER
        : UserCategoryEnum.SBM_DCB_OR_IOB_BOTH_REJECTED_USER;
    }

    let matchedOverrideHomeExperience;

    for (let index = 1; index < sortedLenderStatuses.length; index++) {
      const other = sortedLenderStatuses[index];
      const overrideKey = `${winner.lender}_${winner.status}__${other.lender}_${other.status}`;
      const overrideHomeExperience = crossLenderOverrideMap[overrideKey];
      if (overrideHomeExperience) {
        matchedOverrideHomeExperience = overrideHomeExperience;
      }
    }

    if (matchedOverrideHomeExperience) {
      return matchedOverrideHomeExperience;
    }

    return winnerData.homeExperience;
  }

  public getPostFdUserCategory(
    applications: HomePageNovioApplicationType[],
    hasIssuedCard: boolean,
    lenderStatuses: LenderStatusType[],
  ): UserCategoryEnum | null {
    if (hasIssuedCard) {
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

    const postFdLender = this.normalizeNovioLender(postFdApplication.lender);
    if (!postFdLender) {
      return null;
    }

    const postFdLenderStatus = lenderStatuses.find((lenderStatus) => lenderStatus.lender === postFdLender);
    if (!postFdLenderStatus) {
      return null;
    }

    return this.getUserCategoryForLenderStatus(postFdLender, postFdLenderStatus.status);
  }

  public getYesBankEligibleUserCategory({
    isEligibleForYesNovio,
    yesNovioStatus,
    hasIssuedCard,
    sbmNovioStatus,
    dcbNovioStatus,
    iobNovioStatus,
  }: {
    isEligibleForYesNovio: boolean;
    yesNovioStatus: CustomerNovioCardStatus;
    hasIssuedCard: boolean;
    sbmNovioStatus: CustomerNovioCardStatus;
    dcbNovioStatus: CustomerNovioCardStatus;
    iobNovioStatus: CustomerNovioCardStatus;
  }): UserCategoryEnum | null {
    if (!isEligibleForYesNovio || hasIssuedCard || yesNovioStatus === CustomerNovioCardStatus.REJECTED) {
      return null;
    }

    const hasActiveNonYesJourney = [sbmNovioStatus, dcbNovioStatus, iobNovioStatus].some((status) =>
      activeJourneyStatuses.includes(status),
    );

    if (hasActiveNonYesJourney) {
      return null;
    }

    return this.getUserCategoryForLenderStatus(LenderEnum.YES_NOVIO, yesNovioStatus);
  }

  public getDeepLinkUserCategory(deepLinkLender?: DeepLinkLenderType, hasIssuedCard = false): UserCategoryEnum | null {
    if (!deepLinkLender || hasIssuedCard || deepLinkLender.status === CustomerNovioCardStatus.REJECTED) {
      return null;
    }

    if (
      deepLinkLender.lender === LenderEnum.YES_NOVIO &&
      deepLinkLender.status === CustomerNovioCardStatus.NOT_INITIATED
    ) {
      return null;
    }

    const novioLender = this.normalizeNovioLender(deepLinkLender.lender);
    if (!novioLender) {
      return null;
    }

    return this.getUserCategoryForLenderStatus(novioLender, deepLinkLender.status);
  }

  public getMultiApplicationUserCategory({
    customer,
    homeExperience,
    hasIssuedCard,
    applications,
    hasPostFdApplication,
    isYesCoBrandCardRollout,
  }: {
    customer: Customer;
    homeExperience: UserCategoryEnum;
    hasIssuedCard: boolean;
    applications: HomePageNovioApplicationType[];
    hasPostFdApplication: boolean;
    isYesCoBrandCardRollout: boolean;
  }): UserCategoryEnum | null {
    if (
      !customer.meta?.isEligibleForNovioCardsSection ||
      hasIssuedCard ||
      (this.isYesBankExperience(homeExperience) && !isYesCoBrandCardRollout) ||
      hasPostFdApplication
    ) {
      return null;
    }

    let customerApplication = applications;

    if (!isYesCoBrandCardRollout) {
      customerApplication = applications.filter((application) => application.lender !== LenderEnum.YES_NOVIO);
    }

    if (customerApplication.length < 2) {
      return null;
    }

    return UserCategoryEnum.NOVIO_MULTI_APPLICATION_USER;
  }

  public getNovioCardUserCategory({
    homeExperience,
    yesNovioStatus,
  }: {
    homeExperience: UserCategoryEnum;
    yesNovioStatus: CustomerNovioCardStatus;
  }): UserCategoryEnum {
    if (
      yesNovioStatus === CustomerNovioCardStatus.REJECTED &&
      [
        UserCategoryEnum.SECURED_CARD_NEW_USER,
        UserCategoryEnum.DCB_NEW_USER,
        UserCategoryEnum.IOB_NEW_USER,
        UserCategoryEnum.YES_BANK_NEW_USER,
      ].includes(homeExperience)
    ) {
      return UserCategoryEnum.NOT_ELIGIBLE_USER;
    }

    return homeExperience;
  }

  public getEligibleForUpgrade(homeExperience: UserCategoryEnum, lenderStatuses: LenderStatusType[]): boolean {
    const statuses = lenderStatuses.map((lenderStatus) => lenderStatus.status);
    const hasActiveJourney = statuses.some((status) => activeJourneyStatuses.includes(status));
    const hasIdleLender = statuses.some((status) => idleLenderStatuses.includes(status));
    const hasClosedCard = statuses.includes(CustomerNovioCardStatus.CARD_CLOSED);
    const rejectedCount = statuses.filter((status) => status === CustomerNovioCardStatus.REJECTED).length;

    const isTerminalHomeExperience = [
      UserCategoryEnum.FINAL_STAGE_OR_REJECTED_USER,
      UserCategoryEnum.CARD_ISSUED_USER,
      UserCategoryEnum.DCB_CARD_ISSUED_USER,
    ].includes(homeExperience);

    return !(
      !hasActiveJourney &&
      ((rejectedCount >= 2 && !hasIdleLender) || (isTerminalHomeExperience && hasClosedCard))
    );
  }

  private getLenderDateFields(
    lender: LenderEnum,
    customer: Customer,
    iobCustomerDetail: IobCustomerDetail | null,
  ): Partial<Record<LenderStatusDateField, DateTime | Date | string | null | undefined>> {
    switch (lender) {
      case LenderEnum.YES_NOVIO:
        return {
          issuedAt: customer.customerYesBankLeadDetails?.cardActivationDate,
          rejectedAt: customer.customerYesBankLeadDetails?.updatedAt,
        };
      case LenderEnum.SBM:
        return {
          issuedAt: customer.customerSbmLeadDetails?.cardIssuedDate,
          rejectedAt:
            customer.customerSbmSummary?.permanentRejectionDate || customer.customerSbmLeadDetails?.meta?.rejectedDate,
          cardClosedAt: customer.customerSbmSummary?.cardClosedDate,
        };
      case LenderEnum.DCB_NOVIO:
        return {
          issuedAt: customer.customerDcbLeadDetails?.cardIssuedDate,
          rejectedAt:
            customer.customerDcbSummary?.permanentRejectionDate || customer.customerDcbLeadDetails?.meta?.rejectedDate,
          cardClosedAt: customer.customerDcbSummary?.cardClosedDate,
        };
      case LenderEnum.IOB_NOVIO:
        return {
          issuedAt: iobCustomerDetail?.cardIssuedDate,
          rejectedAt: iobCustomerDetail?.rejectedDate,
        };
      default:
        return {};
    }
  }

  private getStatusDate(entry: LenderStatusType): number {
    const sortCol = lenderUserCategoryByStatus[entry.lender]?.[entry.status]?.sortCol;
    if (!sortCol) {
      return 0;
    }

    return this.toMillis(entry[sortCol]);
  }

  private toMillis(value?: DateTime | Date | string | null): number {
    if (!value) {
      return 0;
    }

    if (DateTime.isDateTime(value)) {
      return value.toMillis();
    }

    if (value instanceof Date) {
      return value.getTime();
    }

    const parsed = Utils.formatDate(value);
    return parsed?.isValid ? parsed.toMillis() : 0;
  }

  private normalizeNovioLender(lender: LenderEnum): LenderEnum | null {
    switch (lender) {
      case LenderEnum.YES:
      case LenderEnum.YES_NOVIO:
        return LenderEnum.YES_NOVIO;
      case LenderEnum.SBM:
        return LenderEnum.SBM;
      case LenderEnum.DCB_NOVIO:
        return LenderEnum.DCB_NOVIO;
      case LenderEnum.IOB_NOVIO:
        return LenderEnum.IOB_NOVIO;
      default:
        return null;
    }
  }

  private isYesBankExperience(userCategory: UserCategoryEnum): boolean {
    return [
      UserCategoryEnum.YES_BANK_NEW_USER,
      UserCategoryEnum.YES_BANK_INTERMEDIATE_USER,
      UserCategoryEnum.YES_BANK_CARD_ISSUED_USER,
    ].includes(userCategory);
  }

  private async updateUserCategoryIfChanged(customer: Customer, newUserCategory: UserCategoryEnum): Promise<void> {
    const existingUserCategory = customer.meta?.userCategory;
    if (existingUserCategory !== newUserCategory) {
      const meta = { ...customer.meta, userCategory: newUserCategory };
      await Customer.validateUpdate(customer.id, { meta });
    }
  }
}

export default new UserCategoryService();
