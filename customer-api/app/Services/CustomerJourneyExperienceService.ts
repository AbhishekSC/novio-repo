import Utils from 'App/Utils/Utils';
import { CacheKeyEnum, CacheDurationEnum } from 'Contracts/enums/Cache';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import CustomerJourneyExperience from 'App/Models/CustomerJourneyExperience';
import { CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';

class CustomerJourneyExperienceService {
  public async getAll(): Promise<CustomerJourneyExperience[]> {
    let data = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.CUSTOMER_JOURNEY_EXPERIENCE);
    if (!data) {
      data = await CustomerJourneyExperience.query();
      data = data.map((row: CustomerJourneyExperience) => row.toObject());

      await Cache.viaStorage('redis')
        .tags(CacheKeyEnum.CUSTOMER_JOURNEY_EXPERIENCE)
        .put(CacheKeyEnum.CUSTOMER_JOURNEY_EXPERIENCE, data, CacheDurationEnum.ONE_HOUR);
    }
    return data;
  }

  public async getCustomerJourneyExperience({
    yesNovioStatus,
    sbmNovioStatus,
    dcbNovioStatus,
    iobNovioStatus,
    isEligibleForYesNovio,
  }: {
    yesNovioStatus: CustomerNovioCardStatus;
    sbmNovioStatus: CustomerNovioCardStatus;
    dcbNovioStatus: CustomerNovioCardStatus;
    iobNovioStatus: CustomerNovioCardStatus;
    isEligibleForYesNovio: boolean;
  }): Promise<CustomerJourneyExperience | null> {
    const customerJourneyExperiences = await this.getAll();
    const customerJourneyExperience = customerJourneyExperiences.find(
      (customerJourneyExperience) =>
        customerJourneyExperience.yesNovioStatus === yesNovioStatus &&
        customerJourneyExperience.sbmNovioStatus === sbmNovioStatus &&
        customerJourneyExperience.dcbNovioStatus === dcbNovioStatus &&
        customerJourneyExperience.iobNovioStatus === iobNovioStatus &&
        customerJourneyExperience.isEligibleForYesNovio === isEligibleForYesNovio,
    );

    return customerJourneyExperience ?? null;
  }
}

export default new CustomerJourneyExperienceService();
