import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import ExternalPartnerApiQueueLog from 'App/Models/ExternalPartnerApiQueueLog';
import { MtuzoStepEnum } from 'App/Libraries/Mtuzo/contract/enums';
import ExternalPartnerApiLog from 'App/Models/ExternalPartnerApiLog';
import ThriweRequestResponseLog from 'App/Models/ThriweRequestResponseLog';
import NotFoundException from 'App/Exceptions/NotFoundException';
import Utils from 'App/Utils/Utils';
import { ThriweStepEnum } from 'App/Libraries/Thriwe/contract/enum';
import CustomerService from 'App/Services/CustomerService';

type PayloadType = { externalPartnerApiQueueLogId: number };
export type ExternalPartnerApiQueuePayload = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  request: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response?: Record<string, any>;
  partnerName: ExternalPartnerNameEnum;
  step: MtuzoStepEnum | ThriweStepEnum;
  requestResponseLogId?: number;
};

export enum ExternalPartnerNameEnum {
  THRIWE = 'THRIWE',
  MTUZO = 'MTUZO',
}

export enum ExternalPartnerErrorEnum {
  BLANK_IMAGE_URL = 'Blank Image Url',
  BLANK_DATA = 'Blank Data',
  BLANK_HIGHLIGHT = 'Blank Highlight',
  BLANK_MAX_SPEND = 'Blank Max Spend',
  BLANK_MIN_SPEND = 'Blank Min Spend',
  BLANK_MAX_DISCOUNT = 'Blank Max Discount',
  BLANK_PERCENT_DISCOUNT = 'Blank Percent Discount',
  BLANK_FIXED_DISCOUNT_AMOUT = 'Blank Fixed Discount Amount',
  BLANK_OUTLET_DISTANCE = 'Blank Outlet Distance',
}

class ExternalPartnerApiQueue extends BaseKafkaQueue<PayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ externalPartnerApiQueueLogId }: PayloadType, errorDetails: string): Promise<void> {
    await ExternalPartnerApiQueueLog.validateUpdate(externalPartnerApiQueueLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
    });
  }

  public async send(options: ExternalPartnerApiQueuePayload): Promise<void> {
    const { step } = options;
    const { id: externalPartnerApiQueueLogId } = await ExternalPartnerApiQueueLog.validateCreate({
      step,
      retryCount: 0,
      partnerName: options.partnerName,
      request: options.request,
      response: options?.response,
      requestResponseLogId: options.requestResponseLogId,
    });
    try {
      await this.add({ externalPartnerApiQueueLogId });
    } catch (error) {
      await this.storeError({ externalPartnerApiQueueLogId }, String(error));
    }
  }

  public async retry({ externalPartnerApiQueueLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ externalPartnerApiQueueLogId });
    } catch (error) {
      await this.storeError({ externalPartnerApiQueueLogId }, String(error));
    }
  }

  public async process({ externalPartnerApiQueueLogId }: PayloadType): Promise<boolean> {
    const externalPartnerApiQueueLog = await ExternalPartnerApiQueueLog.find(externalPartnerApiQueueLogId);
    if (!externalPartnerApiQueueLog) {
      return false;
    }
    const { step, requestResponseLogId } = externalPartnerApiQueueLog;

    if (!step && !requestResponseLogId) {
      return false;
    }
    try {
      switch (externalPartnerApiQueueLog.partnerName) {
        case ExternalPartnerNameEnum.MTUZO:
          await this.handleMtuzoApi(externalPartnerApiQueueLog);
          break;
        case ExternalPartnerNameEnum.THRIWE:
          await this.handleThriweApi(externalPartnerApiQueueLog);
          break;
      }

      await ExternalPartnerApiQueueLog.validateUpdate(externalPartnerApiQueueLog.id, {
        error: false,
        processed: true,
        processedAt: DateTime.local(),
      });
    } catch (error) {
      await this.storeError({ externalPartnerApiQueueLogId }, String(error));
    }
    return true;
  }

  private async handleMtuzoApi(externalPartnerApiQueueLog: ExternalPartnerApiQueueLog): Promise<void> {
    switch (externalPartnerApiQueueLog.step) {
      case MtuzoStepEnum.ONLINE_OFFERS:
        this.handleOnlineOffer(externalPartnerApiQueueLog);
        break;
      case MtuzoStepEnum.ONLINE_OFFER_DETAIL:
        await this.handleOnlineOfferDetail(externalPartnerApiQueueLog);
        break;
      case MtuzoStepEnum.OFFERS_NEAR_ME:
        await this.handleOfferNearMe(externalPartnerApiQueueLog);
        break;
      case MtuzoStepEnum.OFFER_DETAIL:
        await this.handleOffineOfferDetail(externalPartnerApiQueueLog);
    }
  }

  private async handleThriweApi(externalPartnerApiQueueLog: ExternalPartnerApiQueueLog): Promise<void> {
    switch (externalPartnerApiQueueLog.step) {
      case ThriweStepEnum.GET_BENEFIT_GROUPS:
        await this.storeThriweResponsesDiff(externalPartnerApiQueueLog.requestResponseLogId);
        break;
      case ThriweStepEnum.GET_BENEFIT_GROUP_DETAILS:
        await this.storeThriweResponsesDiff(externalPartnerApiQueueLog.requestResponseLogId);
        break;
      case ThriweStepEnum.USER_REGISTRATION:
        await this.checkErrorInThriweResponse(externalPartnerApiQueueLog.requestResponseLogId);
        break;
      case ThriweStepEnum.BENEFIT_GROUP_USER_MAPPING:
        await this.checkErrorInThriweResponse(externalPartnerApiQueueLog.requestResponseLogId);
        break;
      case ThriweStepEnum.USER_MEMBERSHIP_DETAILS:
        await this.checkErrorInThriweResponse(externalPartnerApiQueueLog.requestResponseLogId);
        break;
    }
  }

  private async storeThriweResponsesDiff(requestResponseId: number): Promise<void> {
    const thriweRequestResponseLog = await ThriweRequestResponseLog.find(requestResponseId);

    if (!thriweRequestResponseLog) {
      throw new NotFoundException('Thriwe Request Response Log Not Found');
    }

    if (thriweRequestResponseLog.errorDetails) {
      this.storeThriweError(thriweRequestResponseLog);
    } else {
      const dateToCheck = thriweRequestResponseLog.createdAt
        .minus({ days: 1 })
        .endOf('day')
        .toFormat('yyyy-MM-dd HH:mm:ss');

      const thriweLogToCompare = await ThriweRequestResponseLog.query()
        .where('step', thriweRequestResponseLog.step)
        .andWhere('createdAt', '<', dateToCheck)
        .andWhereNull('errorDetails')
        .orderBy('createdAt', 'desc')
        .first();

      if (thriweLogToCompare) {
        const stringThriweResponse = JSON.stringify(thriweRequestResponseLog.response);
        const stringThriwePreviousResponse = JSON.stringify(thriweLogToCompare.response);

        if (stringThriweResponse !== stringThriwePreviousResponse) {
          await ExternalPartnerApiLog.validateCreate({
            partnerName: ExternalPartnerNameEnum.THRIWE,
            apiName: thriweRequestResponseLog.step,
            currentResponse: thriweRequestResponseLog.response,
            previousResponse: thriweLogToCompare.response,
            benefitGroupId: thriweRequestResponseLog.request.benefitGroupId as string,
          });
        }
      }
    }
  }

  private async checkErrorInThriweResponse(requestResponseId: number): Promise<void> {
    const thriweRequestResponseLog = await ThriweRequestResponseLog.find(requestResponseId);

    if (!thriweRequestResponseLog) {
      throw new NotFoundException('Thriwe Request Response Log Not Found');
    }

    if (thriweRequestResponseLog.errorDetails) {
      await this.storeThriweError(thriweRequestResponseLog);
    }
  }

  private async storeThriweError(thriweRequestResponseLog: ThriweRequestResponseLog): Promise<void> {
    let customerCode;
    if (thriweRequestResponseLog.customerId) {
      customerCode = await CustomerService.getCustomerCodeById(thriweRequestResponseLog.customerId);
    }
    await ExternalPartnerApiLog.validateCreate({
      partnerName: ExternalPartnerNameEnum.THRIWE,
      apiName: thriweRequestResponseLog.step,
      currentResponse: thriweRequestResponseLog.response,
      error: thriweRequestResponseLog.errorDetails,
      customerCode,
    });
  }

  private async handleOnlineOffer(externalPartnerApiQueueLog: ExternalPartnerApiQueueLog): Promise<void> {
    const offers = externalPartnerApiQueueLog.response.response;

    for (const offer of offers) {
      let error = {};
      if (!offer?.imageUrl) {
        error = Object.assign(error, { imageUrl: ExternalPartnerErrorEnum.BLANK_IMAGE_URL });
      }
      if (!offer?.highlight) {
        error = Object.assign(error, { highlight: ExternalPartnerErrorEnum.BLANK_HIGHLIGHT });
      }
      if (!Utils.isEmptyObject(error)) {
        await ExternalPartnerApiLog.validateCreate({
          partnerName: ExternalPartnerNameEnum.MTUZO,
          apiName: externalPartnerApiQueueLog.step,
          error: error,
          brandCode: offer.brandCode,
          offerCode: offer.offerCode,
        });
      }
    }
  }

  private async handleOnlineOfferDetail(externalPartnerApiQueueLog: ExternalPartnerApiQueueLog): Promise<void> {
    if (externalPartnerApiQueueLog?.response) {
      const offer = externalPartnerApiQueueLog?.response.response;
      let error = {};
      if (!offer?.offerData?.maxSpend) {
        error = Object.assign(error, { maxSpend: ExternalPartnerErrorEnum.BLANK_MAX_SPEND });
      }
      if (!offer?.offerData?.minSpend) {
        error = Object.assign(error, { minSpend: ExternalPartnerErrorEnum.BLANK_MIN_SPEND });
      }
      if (!offer?.offerData?.maxDiscount) {
        error = Object.assign(error, { maxDiscount: ExternalPartnerErrorEnum.BLANK_MAX_DISCOUNT });
      }
      if (!offer?.offerData?.percentDiscount) {
        error = Object.assign(error, { percentDiscount: ExternalPartnerErrorEnum.BLANK_PERCENT_DISCOUNT });
      }
      if (!offer?.offerData?.fixedDiscountAmount) {
        error = Object.assign(error, { fixedDiscountAmount: ExternalPartnerErrorEnum.BLANK_FIXED_DISCOUNT_AMOUT });
      }
      await ExternalPartnerApiLog.validateCreate({
        partnerName: ExternalPartnerNameEnum.MTUZO,
        apiName: externalPartnerApiQueueLog.step,
        error: error,
        brandCode: externalPartnerApiQueueLog?.request.brandCode,
        offerCode: externalPartnerApiQueueLog?.request.offerCode,
      });
    } else {
      await ExternalPartnerApiLog.validateCreate({
        partnerName: ExternalPartnerNameEnum.MTUZO,
        apiName: externalPartnerApiQueueLog.step,
        error: { blankData: 'Blank Data' },
        brandCode: externalPartnerApiQueueLog.request.brandCode,
        offerCode: externalPartnerApiQueueLog.request.offerCode,
      });
    }
  }

  private async handleOfferNearMe(externalPartnerApiQueueLog: ExternalPartnerApiQueueLog): Promise<void> {
    const offers = externalPartnerApiQueueLog?.response.response;
    for (const offer of offers) {
      let error = {};
      if (!offer?.imageUrl) {
        error = Object.assign(error, { imageUrl: ExternalPartnerErrorEnum.BLANK_IMAGE_URL });
      }
      if (!offer?.highlight) {
        error = Object.assign(error, { highlight: ExternalPartnerErrorEnum.BLANK_HIGHLIGHT });
      }
      if (!offer?.outletDistance) {
        error = Object.assign(error, { outletDistance: ExternalPartnerErrorEnum.BLANK_OUTLET_DISTANCE });
      }
      if (!Utils.isEmptyObject(error)) {
        await ExternalPartnerApiLog.validateCreate({
          partnerName: ExternalPartnerNameEnum.MTUZO,
          apiName: externalPartnerApiQueueLog.step,
          error: error,
          outletCode: offer.outletCode,
          offerCode: offer.offerCode,
        });
      }
    }
  }

  private async handleOffineOfferDetail(externalPartnerApiQueueLog: ExternalPartnerApiQueueLog): Promise<void> {
    if (externalPartnerApiQueueLog?.response) {
      const offer = externalPartnerApiQueueLog?.response.response;
      let error = {};
      if (!offer?.offerData?.maxSpend) {
        error = Object.assign(error, { maxSpend: ExternalPartnerErrorEnum.BLANK_MAX_SPEND });
      }
      if (!offer?.offerData?.minSpend) {
        error = Object.assign(error, { minSpend: ExternalPartnerErrorEnum.BLANK_MIN_SPEND });
      }
      if (!offer?.offerData?.maxDiscount) {
        error = Object.assign(error, { maxDiscount: ExternalPartnerErrorEnum.BLANK_MAX_DISCOUNT });
      }
      if (!offer?.offerData?.percentDiscount) {
        error = Object.assign(error, { percentDiscount: ExternalPartnerErrorEnum.BLANK_PERCENT_DISCOUNT });
      }
      if (!offer?.offerData?.fixedDiscountAmount) {
        error = Object.assign(error, { fixedDiscountAmount: ExternalPartnerErrorEnum.BLANK_FIXED_DISCOUNT_AMOUT });
      }
      await ExternalPartnerApiLog.validateCreate({
        partnerName: ExternalPartnerNameEnum.MTUZO,
        apiName: externalPartnerApiQueueLog?.step,
        error: error,
        outletCode: externalPartnerApiQueueLog?.request.outletCode,
        offerCode: externalPartnerApiQueueLog?.request.offerCode,
      });
    } else {
      await ExternalPartnerApiLog.validateCreate({
        partnerName: ExternalPartnerNameEnum.MTUZO,
        apiName: externalPartnerApiQueueLog?.step,
        error: { blankData: ExternalPartnerErrorEnum.BLANK_DATA },
        outletCode: externalPartnerApiQueueLog?.request.outletCode,
        offerCode: externalPartnerApiQueueLog?.request.offerCode,
      });
    }
  }
}

export default new ExternalPartnerApiQueue();
