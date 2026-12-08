import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import DealsService, { DealsCacheEventPayload } from 'App/Services/DealsService';
import MtuzoQueueLog from 'App/Models/MtuzoQueueLog';
import MtuzoService from 'App/Libraries/Mtuzo';
import Mobile from 'App/Models/Mobile';

type PayloadType = { mtuzoQueueLogId: number };

class MtuzoQueue extends BaseKafkaQueue<PayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ mtuzoQueueLogId }: PayloadType, error: any): Promise<void> {
    await MtuzoQueueLog.validateUpdate(mtuzoQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: DealsCacheEventPayload): Promise<void> {
    const { id: mtuzoQueueLogId } = await MtuzoQueueLog.create({ params: options, retryCount: 0 });
    try {
      await this.add({ mtuzoQueueLogId });
    } catch (error) {
      console.error(error);
      await this.storeError({ mtuzoQueueLogId }, error);
    }
  }

  public async process({ mtuzoQueueLogId }: PayloadType): Promise<boolean> {
    const mtuzoQueueLog = await MtuzoQueueLog.find(mtuzoQueueLogId);

    if (!mtuzoQueueLog) {
      return false;
    }

    const { params } = mtuzoQueueLog;

    if (!params) {
      return false;
    }

    try {
      const { latitude, longitude, customerId } = params;
      const user = await Mobile.findBy('customerId', customerId);
      if (!user) {
        return false;
      }
      const { creditCardVariantIds, isRecommendedCards } = await DealsService.getCustomerCardVariants(user);
      const { totalCards } = await DealsService.getCardDataFromVariants(user, creditCardVariantIds, isRecommendedCards);
      const cardCodesToFetchOffers = totalCards.map((card) => card.cardCode);
      await MtuzoService.fetchAndStoreDeals({
        customerId,
        cardCodesToFetchOffers,
        latitude,
        longitude,
      });

      Object.assign(mtuzoQueueLog, {
        processed: true,
        processedAt: DateTime.local(),
        error: false,
      });
      await mtuzoQueueLog.save();
    } catch (error) {
      await this.storeError({ mtuzoQueueLogId }, error);
    }

    return true;
  }
}

export default new MtuzoQueue();
