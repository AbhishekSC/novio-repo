import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import Mobile from 'App/Models/Mobile';
import RecommendationService from 'App/Services/RecommendationService';
import { LenderEnum } from 'Contracts/enums/Lender';
import YesEligibilityCheckQueueLog from 'App/Models/YesEligibilityCheckQueueLog';
import YesBankCustomerService from 'App/Services/YesBankCustomerService';
import { OnboardingLenderDeeplinkAssignmentEnum } from 'Contracts/enums/ScreenView';

export type YesEligibilityQueueOptions = {
  customerId: number;
};

type YesEligibilityQueuePayloadType = {
  yesEligibilityCheckLogId: number;
};

class YesEligibilityCheckQueue extends BaseKafkaQueue<YesEligibilityQueuePayloadType> {
  protected async storeError(
    { yesEligibilityCheckLogId }: YesEligibilityQueuePayloadType,
    error: string,
  ): Promise<void> {
    await YesEligibilityCheckQueueLog.validateUpdate(yesEligibilityCheckLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: YesEligibilityQueueOptions): Promise<void> {
    const yesEligibilityCheckLog = await YesEligibilityCheckQueueLog.validateCreate(options);
    try {
      await this.add({ yesEligibilityCheckLogId: yesEligibilityCheckLog.id });
    } catch (error) {
      await this.storeError({ yesEligibilityCheckLogId: yesEligibilityCheckLog.id }, Utils.collectionToString(error));
    }
  }

  public async process({ yesEligibilityCheckLogId }: YesEligibilityQueuePayloadType): Promise<boolean> {
    const yesEligibilityCheckLog = await YesEligibilityCheckQueueLog.find(yesEligibilityCheckLogId);
    if (!yesEligibilityCheckLog) {
      return false;
    }

    if (yesEligibilityCheckLog.processed) {
      return true;
    }

    try {
      const customer = await Customer.find(yesEligibilityCheckLog.customerId);
      const mobile = await Mobile.findOneBy({ customerId: yesEligibilityCheckLog.customerId });
      if (!customer || !mobile) {
        return false;
      }

      const eligibilityCheckResponse = await RecommendationService.getEligibilityForYesNovio(mobile as Mobile);
      let isYesBankRecommended = false;
      if (eligibilityCheckResponse?.creditCard?.noOfCards) {
        isYesBankRecommended = !!eligibilityCheckResponse?.creditCard.data.find(
          (card) => card.lenderId === LenderEnum.YES_NOVIO,
        );
      }

      if (isYesBankRecommended) {
        await YesBankCustomerService.sendYesEligibleEvent({
          status: true,
          customerId: customer.id,
          deeplinkType:
            customer?.meta?.lenderDeeplink?.onboardingAssignment || OnboardingLenderDeeplinkAssignmentEnum.NONE,
          yesEligible: true,
        });
      }
      await Customer.validateUpdate(yesEligibilityCheckLog.customerId, {
        meta: Object.assign({}, customer.meta, { isEligibleForYesNovio: isYesBankRecommended }),
      });

      YesEligibilityCheckQueueLog.validateUpdate(yesEligibilityCheckLogId, {
        response: eligibilityCheckResponse || null,
        processed: true,
        error: false,
        processedAt: DateTime.local(),
        errorDetails: null,
        errorAt: null,
      });

      return true;
    } catch (error) {
      await this.storeError({ yesEligibilityCheckLogId: yesEligibilityCheckLog.id }, Utils.collectionToString(error));
      return false;
    }
  }
}

export default new YesEligibilityCheckQueue();
