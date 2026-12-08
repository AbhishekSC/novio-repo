import OnboardingJourney from 'App/Models/OnboardingJourney';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import Utils from 'App/Utils/Utils';
import { CustomerOnboardingJourneyTypeEnum } from 'Contracts/enums/Customer';

class OnboardingJourneyService {
  public async getAll(): Promise<OnboardingJourney[]> {
    let journeys = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.ONBOARDING_JOURNEY);
    if (!journeys) {
      journeys = await OnboardingJourney.query();
      journeys = journeys.map((journey: OnboardingJourney) => journey.toObject());
      await Cache.tags(CacheKeyEnum.ONBOARDING_JOURNEY).put(
        CacheKeyEnum.ONBOARDING_JOURNEY,
        journeys,
        CacheDurationEnum.ONE_HOUR,
      );
    }

    return journeys;
  }

  public async getJourneyByType(journeyType?: string): Promise<OnboardingJourney[]> {
    journeyType =
      journeyType &&
      Object.values(CustomerOnboardingJourneyTypeEnum).includes(journeyType as CustomerOnboardingJourneyTypeEnum)
        ? journeyType
        : CustomerOnboardingJourneyTypeEnum.DEFAULT;
    const allJourneys = await this.getAll();
    return allJourneys.filter((journey) => journey.journeyType === journeyType).sort((a, b) => a.order - b.order);
  }
}

export default new OnboardingJourneyService();
