import { EventsList } from '@ioc:Adonis/Core/Event';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import SingularQueue from 'App/Queues/SingularQueue';

export default class SingularListener {
  public async handlePurchasedBrandPack(options: EventsList['singular:purchased_brand_pack_details']): Promise<void> {
    await SingularQueue.send({ ...options, step: SingularEventEnum.SNG_PURCHASED_BRAND_PACK_DETAILS });
  }

  public async handleValuePackPayment(options: EventsList['singular:value_pack_payment_status']): Promise<void> {
    await SingularQueue.send({ ...options, step: SingularEventEnum.SNG_VALUE_PACK_PAYMENT });
  }

  public async customerRegistrationComplete(options: EventsList['singular:registration_completed']): Promise<void> {
    await SingularQueue.send({ ...options, step: SingularEventEnum.SNG_CUSTOMER_REGISTRATION_COMPLETE });
  }

  public async handleSbmJourneyStarted(options: EventsList['singular:sbm_journey_started']): Promise<void> {
    await SingularQueue.send({
      ...options,
      step: SingularEventEnum.SNG_SPENSE_WEBHOOK,
      eventName: SingularEventEnum.SNG_JOURNEY_STARTED,
    });
  }

  public async handleDcbSpenseJourneyStarted(
    options: EventsList['singular:dcb_spense_journey_started'],
  ): Promise<void> {
    await SingularQueue.send({
      ...options,
      step: SingularEventEnum.SNG_DCB_SPENSE_WEBHOOK,
      eventName: SingularEventEnum.SNG_DCB_JOURNEY_STARTED,
    });
  }

  public async handleOnboardingJourneySubmitOtp(options: EventsList['singular:onboarding_otp_submit']): Promise<void> {
    await SingularQueue.send({ ...options, step: SingularEventEnum.ONBOARDING_OTP_SUBMIT });
  }

  public async handleOnboardingJourneyStoreName(options: EventsList['singular:onbording_continue']): Promise<void> {
    await SingularQueue.send({ ...options, step: SingularEventEnum.ONBOARDING_CONTINUE });
  }

  public async handleEligibilityStatus(options: EventsList['singular:eligibility_status']): Promise<void> {
    await SingularQueue.send({ ...options });
  }
}
