import { EventsList } from '@ioc:Adonis/Core/Event';
import { FirebaseAnalyticsEventEnum } from 'App/Libraries/Firebase/Analytics/contract/enums';
import FirebaseAnalyticsQueue from 'App/Queues/FirebaseAnalyticsQueue';

export default class FirebaseAnalyticsListener {
  public async handleSbmJourneyStarted(options: EventsList['firebase:sbm_journey_started']): Promise<void> {
    await FirebaseAnalyticsQueue.send({
      ...options,
      step: FirebaseAnalyticsEventEnum.FB_SPENSE_WEBHOOK,
      eventName: FirebaseAnalyticsEventEnum.FB_JOURNEY_STARTED,
    });
  }

  public async handleDcbSpenseJourneyStarted(
    options: EventsList['firebase:dcb_spense_journey_started'],
  ): Promise<void> {
    await FirebaseAnalyticsQueue.send({
      ...options,
      step: FirebaseAnalyticsEventEnum.FB_DCB_SPENSE_WEBHOOK,
      eventName: FirebaseAnalyticsEventEnum.FB_JOURNEY_STARTED,
    });
  }

  public async customerRegistrationComplete(options: EventsList['firebase:registration_completed']): Promise<void> {
    await FirebaseAnalyticsQueue.send({
      ...options,
      step: FirebaseAnalyticsEventEnum.FB_REGISTRATION_COMPLETED,
    });
  }

  public async handleOnboardingJourneySubmitOtp(options: EventsList['firebase:onboarding_otp_submit']): Promise<void> {
    await FirebaseAnalyticsQueue.send({ ...options, step: FirebaseAnalyticsEventEnum.FB_ONBOARDING_OTP_SUBMIT });
  }
}
