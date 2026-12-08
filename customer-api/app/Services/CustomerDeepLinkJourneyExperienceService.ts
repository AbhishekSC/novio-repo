import Utils from 'App/Utils/Utils';
import { CacheKeyEnum, CacheDurationEnum } from 'Contracts/enums/Cache';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import CustomerDeepLinkJourneyExperience from 'App/Models/CustomerDeepLinkJourneyExperience';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';
import { LenderEnum } from 'Contracts/enums/Lender';

class CustomerDeepLinkJourneyExperienceService {
  public async getAll(): Promise<CustomerDeepLinkJourneyExperience[]> {
    let data = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.CUSTOMER_DEEPLINK_JOURNEY_EXPERIENCE);
    if (!data) {
      data = await CustomerDeepLinkJourneyExperience.query();
      data = data.map((row: CustomerDeepLinkJourneyExperience) => row.toObject());

      await Cache.viaStorage('redis')
        .tags(CacheKeyEnum.CUSTOMER_DEEPLINK_JOURNEY_EXPERIENCE)
        .put(CacheKeyEnum.CUSTOMER_DEEPLINK_JOURNEY_EXPERIENCE, data, CacheDurationEnum.ONE_HOUR);
    }
    return data;
  }

  public async getCustomerDeepLinkJourneyExperience({
    lender,
    status,
  }: {
    lender: LenderEnum;
    status: CustomerNovioCardStatus;
  }): Promise<CustomerDeepLinkJourneyExperience | null> {
    const customerDeepLinkJourneyExperiences = await this.getAll();
    const customerDeepLinkJourneyExperience = customerDeepLinkJourneyExperiences.find(
      (experience) => experience.lender === lender && experience.status === status,
    );

    return customerDeepLinkJourneyExperience ?? null;
  }
}

export default new CustomerDeepLinkJourneyExperienceService();
