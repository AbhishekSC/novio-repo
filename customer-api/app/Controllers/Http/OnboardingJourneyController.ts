import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import OnboardingJourney from 'App/Models/OnboardingJourney';
import OnboardingJourneyService from 'App/Services/OnboardingJourneyService';

import GetOnboardingJourneyRequestValidator from 'App/Validators/Requests/GetOnboardingJourneyRequestValidator';

export default class OnboardingJourneyController {
  @RequestValidator(GetOnboardingJourneyRequestValidator)
  public async getJourneyByType({ request }: HttpContextContract): Promise<OnboardingJourney[]> {
    const { journeyType } = request.all();
    const onboardingJourney = await OnboardingJourneyService.getJourneyByType(journeyType);
    return onboardingJourney;
  }
}
