import { EventsList } from '@ioc:Adonis/Core/Event';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import AppsFlyerQueue from 'App/Queues/AppsFlyerQueue';

export default class AppsFlyerListener {
  public async customerRegistrationComplete(options: EventsList['apps_flyer:registration_completed']): Promise<void> {
    await AppsFlyerQueue.send({ ...options, step: AppsFlyerEventEnum.APF_CUSTOMER_REGISTRATION_COMPLETE });
  }

  public async handleSbmJourneyStarted(options: EventsList['apps_flyer:sbm_journey_started']): Promise<void> {
    await AppsFlyerQueue.send({
      ...options,
      step: AppsFlyerEventEnum.APF_SPENSE_WEBHOOK,
      eventName: AppsFlyerEventEnum.APF_JOURNEY_STARTED,
    });
  }

  public async handleDcbSpenseJourneyStarted(
    options: EventsList['apps_flyer:dcb_spense_journey_started'],
  ): Promise<void> {
    await AppsFlyerQueue.send({
      ...options,
      step: AppsFlyerEventEnum.APF_DCB_SPENSE_WEBHOOK,
      eventName: AppsFlyerEventEnum.APF_DCB_JOURNEY_STARTED,
    });
  }

  public async handleOnboardingJourneySubmitOtp(
    options: EventsList['apps_flyer:onboarding_otp_submit'],
  ): Promise<void> {
    await AppsFlyerQueue.send({ ...options, step: AppsFlyerEventEnum.APF_ONBOARDING_OTP_SUBMIT });
  }

  public async handleIobApiEvent(options: EventsList['appsflyer:iob_api_event']): Promise<void> {
    await AppsFlyerQueue.send({
      ...options,
      step: options.step,
    });
  }
}
