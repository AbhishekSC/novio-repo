import _ from 'lodash';
import Mobile from 'App/Models/Mobile';
import CredilioApiService from 'App/Libraries/CredilioApi';
import {
  CreditCardApplicationListResponseDataType,
  FetchedCreditCardApplicationsType,
} from 'App/Libraries/CredilioApi/CreditCardApplicationList';
import NotFoundException from 'App/Exceptions/NotFoundException';
import Utils from 'App/Utils/Utils';
import { ApplicationCreatedByEnum, SourcingPlatformEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import Customer from 'App/Models/Customer';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import { SimplePaginator } from '@adonisjs/lucid/build/src/Database/Paginator/SimplePaginator';
import { DateTime } from 'luxon';
import CustomerStatusSubStatusMappingService from './CustomerStatusSubStatusMappingService';
import {
  ApplicationListGroupEnum,
  ApplicationSourceByEnum,
  ApplicationSourceTagEnum,
  CustomerLinkTypeEnum,
} from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import { AdvisorTypeEnum } from 'Contracts/enums/Advisor';
import CustomerStatusSubStatusMapping from 'App/Models/CustomerStatusSubStatusMapping';
import CustomerService from './CustomerService';
import { FetchedCreditCardApplicationType } from 'App/Libraries/CredilioApi/FetchCreditCardApplications';
import { LenderEnum } from 'Contracts/enums/Lender';

export type CreditCardApplicationType = {
  applicationFormId: number;
  status: string;
  techStatus: string;
  order: number;
  lastUpdatedDate: string;
  cardName: string;
  cardImage: string;
  isNextActionClickable: boolean;
  nextActionUrl?: string;
  nextActionScreen?: CustomerScreenEnum;
  nextAction: string | null;
  sourcedBy: string;
  sourceTag: string;
  sourcingPlatform: SourcingPlatformEnum;
  applicationReferenceNumber?: string;
  helpline: number;
  sourceType: string;
  subStatus?: string;
  createdDate: DateTime;
  lenderName: string;
  currentValue: string;
  initiatedDate: DateTime;
  headline?: string;
  feature1?: string;
  feature2?: string;
  feature3?: string;
  uses?: Record<string, unknown>;
};

export type GetCustomerLeadApplicationsType = {
  showActiveApplications: boolean;
  showInactiveApplications: boolean;
  activeApplications: CreditCardApplicationType[];
  activeApplicationCount: number;
  inactiveApplications: CreditCardApplicationType[];
  inactiveApplicationCount: number;
};

export type GetNeedsAttentionApplicationsType = FetchedCreditCardApplicationType & {
  nextAction?: string;
  order?: number;
};

const NeedsAttentionOrder = {
  [SourcingPlatformEnum.NOVIO]: 1,
  [SourcingPlatformEnum.PARTNER]: 2,
  [SourcingPlatformEnum.CREDILIO]: 3,
};

class CreditCardApplicationService {
  public async getApplications(customerMobile: Mobile): Promise<GetCustomerLeadApplicationsType> {
    const customer = await CustomerService.getCustomer({ mobile: customerMobile });

    const { activeApplications, inactiveApplications } = await this.getActiveInactiveApplications(customer);

    return {
      showActiveApplications: !!activeApplications?.length,
      activeApplicationCount: activeApplications?.length,
      activeApplications,
      showInactiveApplications: !!inactiveApplications?.length,
      inactiveApplicationCount: inactiveApplications?.length,
      inactiveApplications,
    };
  }

  public async getActiveInactiveApplications(customer: Customer): Promise<{
    activeApplications: CreditCardApplicationType[];
    inactiveApplications: CreditCardApplicationType[];
  }> {
    const allStatusMappings = await CustomerStatusSubStatusMappingService.getAll();

    if (customer.pan) {
      await customer.load('mobile');
    }

    const creditCardApplications = await CredilioApiService.getCreditCardApplications(
      customer.id,
      allStatusMappings,
      customer.mobile?.mobile,
      customer.pan,
    );

    if (creditCardApplications.data?.applications?.length) {
      const { activeApplications, inactiveApplications } = await this.processFetchedCreditCardApplications({
        creditCardApplicationData: creditCardApplications.data,
      });

      return {
        activeApplications,
        inactiveApplications,
      };
    } else {
      return {
        activeApplications: [],
        inactiveApplications: [],
      };
    }
  }

  public async getNeedsAttentionApplications(customer: Customer): Promise<{
    activeApplications: GetNeedsAttentionApplicationsType[];
  }> {
    const allStatusMappings = await CustomerStatusSubStatusMappingService.getAll();

    if (customer.pan) {
      await customer.load('mobile');
    }

    const creditCardApplications = await CredilioApiService.fetchCreditCardApplications(
      customer.id,
      allStatusMappings,
      customer.mobile?.mobile,
      customer.pan,
    );

    let activeApplications: GetNeedsAttentionApplicationsType[] = [];
    if (creditCardApplications.data?.length) {
      for (const application of creditCardApplications.data) {
        const statusData = await CustomerStatusSubStatusMappingService.getCustomerStatus(
          application,
          allStatusMappings,
        );
        const applicationListGroup = statusData?.applicationListGroup;
        const nextAction = statusData?.nextValue;

        if (applicationListGroup === ApplicationListGroupEnum.ACTIVE) {
          activeApplications.push({ nextAction, ...application });
        }

        activeApplications = this.filterCardFetchedApplications(activeApplications);
      }
    }

    return {
      activeApplications,
    };
  }

  public async getApplicationsByCustomerId(
    customerId: number,
    page: number,
    limit = 5,
  ): Promise<SimplePaginatorContract<CreditCardApplicationType>> {
    const customer = await Customer.find(customerId);

    if (!customer) {
      throw new NotFoundException('Customer Not found');
    }

    const allStatusMappings = await CustomerStatusSubStatusMappingService.getAll();

    if (customer.pan) {
      await customer.load('mobile');
    }

    const creditCardApplications = await CredilioApiService.getCreditCardApplications(
      customer.id,
      allStatusMappings,
      customer.mobile?.mobile,
      customer.pan,
      page,
      limit,
    );

    if (creditCardApplications?.data?.applications?.length) {
      const { activeApplications, inactiveApplications } = await this.processFetchedCreditCardApplications({
        creditCardApplicationData: creditCardApplications.data,
        isDetailPage: true,
        isAdmin: true,
      });
      const mergedApplications = activeApplications.concat(inactiveApplications);

      return new SimplePaginator(
        creditCardApplications.data.total,
        creditCardApplications.data.perPage,
        creditCardApplications.data.currentPage,
        ...mergedApplications,
      );
    }

    return new SimplePaginator(0, limit, 1);
  }

  private async processFetchedCreditCardApplications({
    creditCardApplicationData,
    isDetailPage,
    isAdmin,
  }: {
    creditCardApplicationData: CreditCardApplicationListResponseDataType;
    isDetailPage?: boolean;
    isAdmin?: boolean;
  }): Promise<{
    activeApplications: CreditCardApplicationType[];
    inactiveApplications: CreditCardApplicationType[];
  }> {
    const activeApplications: CreditCardApplicationType[] = [];
    const inactiveApplications: CreditCardApplicationType[] = [];
    const defaultCardImage = Utils.defaultCardImage;

    const allStatusMappings = await CustomerStatusSubStatusMappingService.getAll();

    for (const application of creditCardApplicationData.applications) {
      // Not to send SBM applications to customers
      if (!isAdmin && application.lenderId === LenderEnum.CREDILIO_GILD) {
        continue;
      }

      let data = {
        cardName: application.cardName || 'Credit Card Application',
        lastUpdatedDate: application.lastUpdatedDate,
      } as CreditCardApplicationType;
      data = isDetailPage
        ? ({
            ...data,
            lenderName: application.lenderName,
            currentValue: application.currentValue,
            subStatus: application.subStatus,
            initiatedDate: application.createdDate,
            sourceType: application.sourceType,
          } as CreditCardApplicationType)
        : ({
            ...data,
            applicationFormId: application.applicationFormId,
            applicationReferenceNumber: application.applicationReferenceNumber,
            cardImage: application.cardImage || defaultCardImage,
            headline: application.headline,
            feature1: application.feature1,
            feature2: application.feature2,
            feature3: application.feature3,
            uses: application.uses,
            helpline:
              application.advisorType === AdvisorTypeEnum.INDIVIDUAL
                ? application.advisorMobileNumber || Utils.credilioCallCentreNumber
                : Utils.credilioCallCentreNumber,
          } as CreditCardApplicationType);

      const { applicationListGroup, ...actionableData } = await this.getActionableData(application, allStatusMappings);
      const applicationActionableData = isDetailPage ? { status: actionableData.status } : actionableData;

      if (applicationListGroup === ApplicationListGroupEnum.ACTIVE) {
        activeApplications.push({ ...data, ...applicationActionableData });
      } else if (applicationListGroup === ApplicationListGroupEnum.PAST) {
        inactiveApplications.push({ ...data, ...applicationActionableData });
      } else if (isAdmin) {
        activeApplications.push({ ...data, ...applicationActionableData });
      }
    }

    return { activeApplications, inactiveApplications };
  }

  private filterCardFetchedApplications(
    activeApplications: GetNeedsAttentionApplicationsType[],
  ): GetNeedsAttentionApplicationsType[] {
    const applications: GetNeedsAttentionApplicationsType[] = [];
    let cardFetchedApplications: GetNeedsAttentionApplicationsType[] = [];

    for (const application of activeApplications) {
      if (application.techStatus === 'CARD_FETCHED') {
        cardFetchedApplications.push(application);
      } else {
        applications.push(application);
      }
    }

    cardFetchedApplications = cardFetchedApplications.map((application) => {
      application.order = NeedsAttentionOrder[application.sourcingPlatform];
      return application;
    });
    cardFetchedApplications = _.sortBy(cardFetchedApplications, 'order');

    return cardFetchedApplications.length ? [cardFetchedApplications[0], ...applications] : applications;
  }

  private async getActionableData(
    application: FetchedCreditCardApplicationsType,
    allStatusMappings?: CustomerStatusSubStatusMapping[],
  ): Promise<{
    status: string;
    isNextActionClickable: boolean;
    nextActionUrl?: string;
    nextAction: string | null;
    sourcedBy: ApplicationSourceByEnum | string;
    sourceTag: ApplicationSourceTagEnum | string;
    applicationListGroup: ApplicationListGroupEnum | null;
  }> {
    let sourcedBy: ApplicationSourceByEnum | string = ApplicationSourceByEnum.APPLIED_ON_CREDILIO_PRO;
    let sourceTag: ApplicationSourceTagEnum | string = ApplicationSourceTagEnum.EXCLUSIVE_DIGITAL_PARTNER;
    if (application.sourcingPlatform === SourcingPlatformEnum.NOVIO) {
      sourcedBy = ApplicationSourceByEnum.APPLIED_ON_NOVIO_APP;
      sourceTag = '';
    } else if (
      application.createdBy === ApplicationCreatedByEnum.ADVISOR &&
      application.sourcingPlatform !== SourcingPlatformEnum.PARTNER
    ) {
      sourcedBy = application.sourceName || '';
      sourceTag = ApplicationSourceTagEnum.DIGITAL_FINANCIAL_ADVISOR;
    } else if (application.sourcingPlatform === SourcingPlatformEnum.PARTNER) {
      sourcedBy = 'Applied on ' + application.sourceName;
    }

    const statusData = await CustomerStatusSubStatusMappingService.getCustomerStatus(application, allStatusMappings);
    if (statusData) {
      const status = statusData?.displayStatus || '';

      let nextActionData = {};
      if (statusData.isClickable) {
        nextActionData =
          statusData.linkType === CustomerLinkTypeEnum.CREDILIO_GILD_URL
            ? { nextActionScreen: CustomerScreenEnum.SBM_CARD_DETAILS }
            : { nextActionUrl: application.resumeUrl };
      }

      return {
        status,
        isNextActionClickable:
          statusData.isClickable &&
          (!!application.resumeUrl || statusData.linkType === CustomerLinkTypeEnum.CREDILIO_GILD_URL),
        nextAction: statusData.nextValue,
        sourcedBy,
        sourceTag,
        applicationListGroup: statusData.applicationListGroup,
        ...nextActionData,
      };
    }

    return {
      status: application.currentValue,
      isNextActionClickable: false,
      nextAction: null,
      sourcedBy,
      sourceTag,
      applicationListGroup: null,
    };
  }
}

export default new CreditCardApplicationService();
