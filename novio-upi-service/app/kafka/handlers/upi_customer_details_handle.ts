import { KafkaTopic } from '#contracts/enums/kafka_topic';
import CommonHelper from '#helpers/common';
import UpiCustomerDetail, { type DeviceInfoType } from '#models/upi_customer_detail';
import { type KafkaTopicHandler } from '#types/kafka_handler';
import NovioLoggerProducer from '#producers/novio_logging_producer';
import { DateTime } from 'luxon';
import { LoggingIdentifierEnum, LoggingLogTypeEnum } from '#contracts/enums/core';

type UpiCustomerDetailsPayloadType = Partial<{
  mobile: number;
  email: string;
  deviceInfo: DeviceInfoType;
  fullName: string;
  cardSummary: {
    sbmStatus: string;
    sbmCardNumber: string;
    dcbStatus: string;
    dcbCardNumber: string;
    iobStatus: string;
    iobCardNumber: string;
    yesBankStatus: string;
    yesBankCardNumber: string;
  };
}> & {
  novioCode: string;
};

export class UpiCustomerDetailsHandler implements KafkaTopicHandler {
  public readonly topic = KafkaTopic.NOVIO_CUSTOMER_DETAILS;

  public async process(payload: UpiCustomerDetailsPayloadType): Promise<boolean> {
    try {
      const customerDetails = await UpiCustomerDetail.findOne({ novioCode: payload.novioCode });
      if (!customerDetails) {
        await UpiCustomerDetail.validateCreate(payload);
        return true;
      }
      const summary = { ...customerDetails.cardSummary, ...payload.cardSummary };
      await UpiCustomerDetail.validateUpdate(customerDetails.id, {
        ...payload,
        cardSummary: summary,
      });
      return true;
    } catch (error) {
      await this.errorHandler(CommonHelper.collectionToString(error), payload);
      return false;
    }
  }

  public async errorHandler(error: string, payload: UpiCustomerDetailsPayloadType): Promise<void> {
    await NovioLoggerProducer.send({
      eventId: CommonHelper.stringNanoid(),
      createdAt: DateTime.now().toSQL(),
      logType: LoggingLogTypeEnum.DEBUGGING,
      novioCode: payload.novioCode,
      identifier: LoggingIdentifierEnum.UPI_QUEUE_PROCESSING,
      status: 'error',
      errorMessage: error,
      responseTime: 0,
      request: payload,
      response: {},
      metadata: {
        topic: KafkaTopic.NOVIO_CUSTOMER_DETAILS,
      },
    });
  }
}
