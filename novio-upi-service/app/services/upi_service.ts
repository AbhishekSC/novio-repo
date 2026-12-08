import UpiWebhookLog from '#models/upi_webhook_log';
import { type UpiWebhookEncryptedPayloadType } from '#types/upi';
import { UpiEventWhiteList, type UpiUrlTypeEnum } from '#contracts/enums/upi';
import { type SuccessType } from '#types/core';
import UpiWebhookProducer from '#producers/upi_webhook_producer';
import NoDataFoundException from '#exceptions/no_data_found_exception';
import UpiCustomerDetail from '#models/upi_customer_detail';
import OliveService from '#libraries/olive/index';
import { ResponseStatusEnum } from '#libraries/olive/contract/enum/index';
import UnProcessableException from '#exceptions/un_processable_exception';
import CommonHelper from '#helpers/common';
import { type AppPlatform, NotificationChannelEnum, NotificationTypeEnum } from '#contracts/enums/kafka_topic';
import NovioNotificationProducer from '#producers/novio_notification_producer';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import NovioLoggerProducer from '#producers/novio_logging_producer';
import { LoggingIdentifierEnum, LoggingLogTypeEnum } from '#contracts/enums/core';
import { Logger } from '@adonisjs/core/logger';
import { MonitoringCode } from '#contracts/enums/monitoring_code';

export type OliveUpiResponseParamsType = {
  handler: string;
  baseUrl: string;
  sslKey: string;
  env: string;
  debug: boolean;
  sslEnable: boolean;
};

export type InitiateOliveUpiResponseType = {
  success: boolean;
  data: {
    merchantId: string;
    merchantChannelId: string;
    subMerchantId: string;
    merchantMccCode: string;
    uniqueCustomerId: string;
    timestamp: string;
    uniqueTransactionId: string;
    mobileNumber: string;
    merchantChecksum: string;
    customerName: string;
    merchantAuthToken: string;
    customerEmail?: string;
    config: OliveUpiResponseParamsType & { appId: string };
  };
};

class UpiService {
  private readonly logger = new Logger({ code: MonitoringCode.NOVIO_UPI_SERVICE, name: 'UpiService' });

  public async consumeWebhook(
    transactionId: string,
    payload: UpiWebhookEncryptedPayloadType,
    urlType?: UpiUrlTypeEnum,
  ): Promise<SuccessType> {
    try {
      const upiWebhookLog = await UpiWebhookLog.validateCreate({
        transactionId,
        responseEncrypted: payload,
        retryCount: 0,
        urlType: urlType,
      });
      await UpiWebhookProducer.send({ id: upiWebhookLog.id });
      return {
        success: true,
      };
    } catch (error) {
      this.logger.error(`Failed to consume webhook for transactionId ${transactionId}:`, {
        error,
        status: 'error',
        transactionId,
        payload,
        urlType,
      });
      return {
        success: false,
      };
    }
  }

  public async initiate(novioCode: string): Promise<InitiateOliveUpiResponseType> {
    const customerDetails = await UpiCustomerDetail.findOne({ novioCode });
    if (!customerDetails) {
      throw new NoDataFoundException(`Customer not found`);
    }
    const customerDevice = customerDetails.deviceInfo;
    if (!customerDevice) {
      throw new UnProcessableException('Customer device not found');
    }

    const generateTokenData = await OliveService.generateToken({
      novioCode: customerDetails.novioCode,
      mobile: customerDetails.mobile.toString(),
    });

    if (generateTokenData.status === ResponseStatusEnum.FAILED) {
      throw new UnProcessableException('Something went wrong. Please try again later');
    }

    if (!generateTokenData.request || !generateTokenData.response) {
      throw new UnProcessableException('Something went wrong. Please try again later');
    }

    const configValues = OliveService.getconfigKeys();
    const appId = OliveService.getAppId(customerDevice.platform as AppPlatform);

    const request = generateTokenData.request;
    const response = generateTokenData.response?.data;

    return {
      success: true,
      data: {
        customerEmail: 'dummy@credilio.in',
        uniqueCustomerId: request.uniqueCustomerId,
        mobileNumber: `91${customerDetails.mobile.toString()}`,
        timestamp: request.timestamp,
        uniqueTransactionId: request.uniqueTransactionId,
        merchantChannelId: request.merchantChannelId as string,
        subMerchantId: request.subMerchantId,
        merchantMccCode: response?.merchantMccCode,
        merchantId: request.merchantId,
        merchantChecksum: request.merchantChecksum,
        customerName: customerDetails.fullName,
        merchantAuthToken: response?.merchantauthtoken,
        config: { ...configValues, appId },
      },
    };
  }

  public async OliveUpiEvent(novioCode: string, payload: Record<string, unknown>): Promise<SuccessType> {
    const customer = await UpiCustomerDetail.findOne({ novioCode });
    if (!customer) {
      throw new NoDataFoundException(`Customer not found`);
    }
    const parsedEventData = this.parseJsonString(payload.data as string);
    const eventName = parsedEventData?.eventName as string | undefined;

    await NovioLoggerProducer.send({
      eventId: CommonHelper.stringNanoid(),
      createdAt: DateTime.now().toSQL(),
      logType: LoggingLogTypeEnum.API_SDK_REQUEST,
      novioCode,
      identifier: LoggingIdentifierEnum.API_SDK_REQUEST,
      status: 'success',
      responseTime: 0,
      request: parsedEventData,
      response: {},
    });

    if (eventName && UpiEventWhiteList.includes(eventName?.toLowerCase())) {
      await Promise.all([
        NovioNotificationProducer.send({
          eventId: randomUUID(),
          idempotencyKey: randomUUID(),
          novioCode: novioCode,
          channel: NotificationChannelEnum.CLEVER_TAP,
          notificationCode: eventName,
          timestamp: Date.now(),
          version: 1,
          payload: {
            eventPayload: {
              type: NotificationTypeEnum.EVENT,
              timestamp: DateTime.now().toMillis(),
              identity: novioCode,
              eventName: eventName,
              eventData: parsedEventData,
            },
          },
        }),
        NovioNotificationProducer.send({
          eventId: randomUUID(),
          idempotencyKey: randomUUID(),
          novioCode: novioCode,
          channel: NotificationChannelEnum.MIX_PANEL,
          notificationCode: eventName,
          timestamp: Date.now(),
          version: 1,
          payload: {
            eventPayload: {
              event: eventName,
              properties: {
                time: Math.floor(DateTime.now().toMillis() / 1000),
                $insert_id: randomUUID(),
                distinct_id: novioCode,
                ...parsedEventData,
              },
            },
          },
        }),
      ]);
    }
    return { success: true };
  }

  private parseJsonString(data: string, maxDepth = 3): Record<string, unknown> {
    let parsed: unknown = data;
    let depth = 0;
    try {
      while (typeof parsed === 'string' && depth < maxDepth) {
        if (!CommonHelper.isValidJSONString(parsed)) {
          break;
        }
        parsed = JSON.parse(parsed);
        depth++;
      }
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (typeof parsed[0] === 'object' && parsed[0] !== null) {
          return parsed[0] as Record<string, unknown>;
        }
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return {};
    } catch (error) {
      this.logger.error('Failed to parse JSON string:', { error, data, maxDepth });
      return {};
    }
  }
}
export default new UpiService();
