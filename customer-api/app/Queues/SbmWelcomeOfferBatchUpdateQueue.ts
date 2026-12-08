import { validator } from '@ioc:Adonis/Core/Validator';
import SbmCustomerWelcomeOfferBatchUpdateRow from 'App/Models/SbmCustomerWelcomeOfferBatchUpdateRow';
import SbmCustomerWelcomeOfferQueueLog from 'App/Models/SbmCustomerWelcomeOfferQueueLog';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import _ from 'lodash';
import { DateTime } from 'luxon';
import { BatchUpdateEventOptions } from 'start/events/misc';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import SbmCustomerWelcomeOfferBatchUpdateRowValidator from 'App/Validators/Models/SbmCustomerWelcomeOfferBatchUpdateRowValidator';

type SbmWelcomeOfferBatchUpdatePayloadType = { logId: number };

export type WelcomeOfferJsonType = {
  'Promo Code': string;
  Offer: string;
};

const WelcomeOfferKeyMapping: Record<keyof WelcomeOfferJsonType, string> = {
  'Promo Code': 'promoCode',
  Offer: 'offer',
};

class SbmWelcomeOfferBatchUpdateQueue extends BaseKafkaQueue<SbmWelcomeOfferBatchUpdatePayloadType> {
  protected async storeError({ logId }: SbmWelcomeOfferBatchUpdatePayloadType, error: string): Promise<void> {
    await SbmCustomerWelcomeOfferQueueLog.validateUpdate(logId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: BatchUpdateEventOptions): Promise<void> {
    const sbmWelcomeOfferQueueLog = await SbmCustomerWelcomeOfferQueueLog.validateCreate(options);
    try {
      await this.add({ logId: sbmWelcomeOfferQueueLog.id });
    } catch (error) {
      await this.storeError({ logId: sbmWelcomeOfferQueueLog.id }, error);
    }
  }

  public async process({ logId }: SbmWelcomeOfferBatchUpdatePayloadType): Promise<boolean> {
    const sbmWelcomeOfferQueueLog = await SbmCustomerWelcomeOfferQueueLog.find(logId);
    if (!sbmWelcomeOfferQueueLog) {
      return false;
    }

    if (sbmWelcomeOfferQueueLog.isCompleted) {
      return true;
    }

    try {
      await sbmWelcomeOfferQueueLog.load('document');
      if (!sbmWelcomeOfferQueueLog.document) {
        throw { message: 'Document not found' };
      }

      const uploadedFileName = sbmWelcomeOfferQueueLog.document.getStoreInfoKey();
      const filePath = await DocumentService.download(uploadedFileName);

      await this.storeRowWiseData(filePath, sbmWelcomeOfferQueueLog.id);

      await SbmCustomerWelcomeOfferQueueLog.validateUpdate(sbmWelcomeOfferQueueLog.id, {
        isCompleted: true,
        success: true,
      });

      return true;
    } catch (error) {
      await this.storeError({ logId: sbmWelcomeOfferQueueLog.id }, Utils.collectionToString(error));
      return false;
    }
  }

  public async storeRowWiseData(filePath: string, logId: number): Promise<void> {
    const welomeOffersData = await Utils.csvToJson<WelcomeOfferJsonType>(filePath);
    const transposedWelcomeOffers = this.transpose(welomeOffersData, WelcomeOfferKeyMapping);

    for (const welcomeOffer of transposedWelcomeOffers) {
      try {
        const validatedData = await validator.validate(
          new SbmCustomerWelcomeOfferBatchUpdateRowValidator(welcomeOffer),
        );

        await SbmCustomerWelcomeOffer.validateCreate({
          promoCode: validatedData.promoCode,
          offer: validatedData.offer,
        });

        await SbmCustomerWelcomeOfferBatchUpdateRow.validateCreate({
          ...welcomeOffer,
          response: 'success',
          logId,
          success: true,
        });
      } catch (error) {
        await SbmCustomerWelcomeOfferBatchUpdateRow.validateCreate({
          ...welcomeOffer,
          logId,
          error: true,
          response:
            error.messages && _.isObject(error.messages)
              ? Object.entries(error.messages)
                  .map((msg) => msg.join(' - '))
                  .join(',')
              : error.messages || error.message || error,
        });
      }
    }
  }

  private transpose(jsonData: WelcomeOfferJsonType[], keyMap: Record<string, string>): Record<string, string>[] {
    return jsonData
      .map((data) => {
        return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
      })
      .map((data) => {
        return { ...data, partnerName: data.partnerName?.toUpperCase(), offer: _.capitalize(data.offer) };
      });
  }
}

export default new SbmWelcomeOfferBatchUpdateQueue();
