import { ProductEnum } from 'Contracts/enums/ProductEnum';
import CustomerStatusSubStatusMapping from 'App/Models/CustomerStatusSubStatusMapping';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import _ from 'lodash';
import { FetchedCreditCardApplicationsType } from 'App/Libraries/CredilioApi/CreditCardApplicationList';
import { FetchedCreditCardApplicationType } from 'App/Libraries/CredilioApi/FetchCreditCardApplications';
import { ApplicationCreatedByEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import { CustomerLeadTypeEnum } from 'Contracts/enums/CustomerStatusSubStatusMappingEnum';
import { lenderMappedInStatuses } from 'Contracts/constants/CustomerStatusSubStatusMapping';
import Utils from 'App/Utils/Utils';

class CustomerStatusSubStatusMappingService {
  public async getAllCreditCardCurrentValues(mappings?: CustomerStatusSubStatusMapping[]): Promise<string[]> {
    let statusMappings = mappings?.length ? mappings : await this.getAll();
    statusMappings = statusMappings.filter((statusMapping) => statusMapping.productId === ProductEnum.CREDIT_CARD);
    return _.uniq(_.map(statusMappings, 'currentValue'));
  }

  public async getAll(): Promise<CustomerStatusSubStatusMapping[]> {
    let statusMappings = await Cache.viaStorage(Utils.cacheStorage()).get(
      CacheKeyEnum.CUSTOMER_STATUS_SUB_STATUS_MAPPING_ALL,
    );

    if (!statusMappings) {
      statusMappings = await CustomerStatusSubStatusMapping.query().orderBy('currentValue');
      statusMappings = statusMappings.map((row: CustomerStatusSubStatusMapping) => row.toObject());
      await Cache.tags(CacheKeyEnum.CUSTOMER_STATUS_SUB_STATUS_MAPPING_ALL).put(
        CacheKeyEnum.CUSTOMER_STATUS_SUB_STATUS_MAPPING_ALL,
        statusMappings,
        CacheDurationEnum.ONE_HOUR,
      );
    }

    return statusMappings;
  }

  public async getCustomerStatus(
    application: FetchedCreditCardApplicationsType | FetchedCreditCardApplicationType,
    allStatusMappings?: CustomerStatusSubStatusMapping[],
  ): Promise<CustomerStatusSubStatusMapping | null> {
    const lenderId = lenderMappedInStatuses.includes(application.lenderId as (typeof lenderMappedInStatuses)[number])
      ? (application.lenderId as (typeof lenderMappedInStatuses)[number])
      : null;

    return this.filterOneBy({
      lenderId,
      productId: application.productId,
      status: application.currentValue,
      subStatus: application.subStatus,
      createdBy: application.createdBy,
      leadType: application.journeyType,
      allStatusMappings,
    });
  }

  public async filterOneBy({
    lenderId,
    productId,
    status,
    subStatus,
    createdBy,
    leadType,
    allStatusMappings,
  }: {
    lenderId: (typeof lenderMappedInStatuses)[number] | null;
    productId: ProductEnum;
    status: string;
    subStatus?: string | null;
    createdBy: ApplicationCreatedByEnum;
    leadType: CustomerLeadTypeEnum;
    allStatusMappings?: CustomerStatusSubStatusMapping[];
  }): Promise<CustomerStatusSubStatusMapping | null> {
    allStatusMappings = allStatusMappings ?? (await this.getAll());

    return (
      allStatusMappings.find(
        (mapping) =>
          mapping.currentValue.toLowerCase() === status.toLowerCase() &&
          mapping.leadType === leadType &&
          mapping.createdBy === createdBy &&
          mapping.lenderId === lenderId &&
          mapping.productId === productId &&
          mapping.subStatus?.toLowerCase() === subStatus?.toLowerCase(),
      ) || null
    );
  }
}

export default new CustomerStatusSubStatusMappingService();
