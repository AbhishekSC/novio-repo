import env from '#start/env';
import CommonHelper from '#helpers/common';
import { type UpiResponseParamsType } from '#types/upi';
import { UpiStepEnum, ResponseStatusEnum } from './contract/enum/index.ts';
import GenerateTokenService, {
  type GenerateTokenRequestDataType,
  type GenerateTokenResponseDataType,
} from './generate-token/index.ts';
import { MonitoringCode } from '#contracts/enums/monitoring_code';
import MonitoringService from '#services/monitoring_service';
import { createCipheriv, createHash } from 'node:crypto';
import { type UpiConfig } from './contract/type/index.ts';
import oliveUpiConfig from '#config/olive_config';
import { DateTime } from 'luxon';
import { AppPlatform } from '#contracts/enums/kafka_topic';
import { LoggingIdentifierEnum, LoggingLogTypeEnum } from '#contracts/enums/core';
import NovioLoggerProducer from '#producers/novio_logging_producer';

const UpiCodeMapping = {
  [UpiStepEnum.GENERATE_TOKEN]: MonitoringCode.OLIVE_UPI_GENERATE_TOKEN,
};

class OliveService {
  private get sslKey(): string {
    return env.get('OLIVE_SSL_KEY');
  }

  private get productionKeys(): UpiResponseParamsType {
    return {
      handler: '@nvdcb',
      baseUrl: 'https://upitpap.dcbbank.com/',
      sslKey: this.sslKey,
      env: 'PROD',
      debug: false,
      sslEnable: false,
    };
  }

  private get uatKeys(): UpiResponseParamsType {
    return {
      handler: '@nvdcb',
      baseUrl: 'https://upitpapuat.dcbbank.com/',
      sslKey: this.sslKey,
      env: 'UAT',
      debug: true,
      sslEnable: false,
    };
  }

  public getconfigKeys(): UpiResponseParamsType {
    return CommonHelper.isProduction() ? this.productionKeys : this.uatKeys;
  }

  public getAppId(platform: string): string {
    const productionAppId = platform === AppPlatform.IOS ? 'com.novio.customer.ios' : 'com.novio.customer';
    return CommonHelper.isProduction() ? productionAppId : 'com.olive.dcb';
  }

  private getUpiApiCode(step: UpiStepEnum): MonitoringCode {
    return UpiCodeMapping[step];
  }

  public async generateToken({ mobile, novioCode }: { mobile: string; novioCode: string }): Promise<{
    status: ResponseStatusEnum;
    request?: GenerateTokenRequestDataType;
    response?: GenerateTokenResponseDataType;
  }> {
    const step = UpiStepEnum.GENERATE_TOKEN;
    const code = this.getUpiApiCode(step);
    const { merchantId, merchantChannelId, subMerchantId, mccCode } = this.apiKey;
    const timestamp = this.getUpiTimestamp();
    const uniqueTransactionId = this.genrateUniqueTxnId();
    const uniqueCustomerId = novioCode;
    const emailValue = 'dummy@credilio.in';
    const merchantChecksum = await this.generateChecksum(uniqueCustomerId, timestamp, mobile, uniqueTransactionId);

    const generateTokenRequest: GenerateTokenRequestDataType = {
      mobile,
      email: emailValue,
      merchantId,
      merchantChannelId,
      subMerchantId,
      mccCode,
      uniqueCustomerId,
      timestamp,
      uniqueTransactionId,
      merchantChecksum,
    };

    let responseTime;

    try {
      const generateTokenService = new GenerateTokenService();
      const generateTokenResponse = await generateTokenService.call(generateTokenRequest);

      responseTime = generateTokenResponse?.responseTime;

      const tokenResponse = {
        code: generateTokenResponse.response?.code,
        result: generateTokenResponse.response?.result,
        data: {
          merchantauthtoken: generateTokenResponse.response?.data?.merchantauthtoken,
          merchantChecksum: generateTokenRequest.merchantChecksum,
          timestamp: generateTokenRequest.timestamp,
          merchantChannelId: generateTokenRequest.merchantChannelId,
          subMerchantId: generateTokenRequest.subMerchantId,
          merchantMccCode: generateTokenRequest.mccCode,
          merchantId: generateTokenRequest.merchantId,
        },
      };
      const isSuccessResponse = generateTokenResponse?.response?.result?.toLowerCase() === 'success';

      MonitoringService.logMetric({
        code,
        responseTime,
        novioCode,
        status: isSuccessResponse ? 'success' : 'error',
        payload: {
          customerId: generateTokenRequest.uniqueCustomerId,
          uniqueTxnId: generateTokenRequest.uniqueTransactionId,
        },
        ...(isSuccessResponse ? {} : { error: generateTokenResponse?.response }),
      });

      if (!generateTokenResponse?.response?.data) {
        return {
          status: ResponseStatusEnum.FAILED,
        };
      }

      await NovioLoggerProducer.send({
        eventId: CommonHelper.stringNanoid(),
        createdAt: DateTime.now().toSQL(),
        logType: LoggingLogTypeEnum.REQUEST_RESPONSE,
        novioCode,
        identifier: LoggingIdentifierEnum.GENERATE_TOKEN,
        status: isSuccessResponse ? 'success' : 'error',
        errorMessage: isSuccessResponse ? '' : JSON.stringify(generateTokenResponse?.response),
        responseTime,
        request: generateTokenRequest,
        response: tokenResponse,
      });

      return {
        status: ResponseStatusEnum.SUCCESS,
        request: generateTokenRequest,
        response: tokenResponse as GenerateTokenResponseDataType,
      };
    } catch (error) {
      MonitoringService.logMetric({
        code,
        responseTime,
        novioCode,
        status: 'error',
        payload: {
          customerId: generateTokenRequest.uniqueCustomerId,
          uniqueTxnId: generateTokenRequest.uniqueTransactionId,
        },
        error: error as Record<string, unknown>,
      });

      await NovioLoggerProducer.send({
        eventId: CommonHelper.stringNanoid(),
        createdAt: DateTime.now().toSQL(),
        logType: LoggingLogTypeEnum.REQUEST_RESPONSE,
        novioCode,
        identifier: LoggingIdentifierEnum.GENERATE_TOKEN,
        status: 'error',
        errorMessage: (error as Error)?.message || 'Unknown error',
        responseTime,
        request: generateTokenRequest,
        response: {},
      });

      return {
        status: ResponseStatusEnum.FAILED,
      };
    }
  }

  private sha256(data: string): Buffer {
    return createHash('sha256').update(data).digest();
  }

  private encrypt(key: Buffer, data: Buffer): Buffer {
    try {
      const iv = Buffer.alloc(16, 0);
      const cipher = createCipheriv('aes-256-cbc', key, iv);
      const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
      return encrypted; // Do not prepend IV unless required
    } catch (error) {
      throw new Error(`Encryption failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private getSecretKey(): string {
    const secretKey = env.get('OLIVE_SECRET_KEY');
    if (!secretKey) {
      throw new Error('Secret key not found in environment variables.');
    }
    return secretKey;
  }

  private async generateChecksum(
    uniqueCustomerId: string,
    timestamp: string,
    mobile: string,
    uniqueTransactionId: string,
  ): Promise<string> {
    const { merchantId, merchantChannelId, subMerchantId, mccCode } = this.apiKey;
    try {
      const checksumInput = [
        merchantId || '',
        merchantChannelId || '',
        subMerchantId || '',
        mccCode || '',
        uniqueCustomerId || '',
        timestamp || '',
        mobile || '',
        uniqueTransactionId || '',
      ].join('');

      const checksumBuffer = this.sha256(checksumInput);
      const secretKey = this.getSecretKey();
      const skeyBuffer = Buffer.from(secretKey.trim(), 'hex');

      const encryptedData = this.encrypt(skeyBuffer, checksumBuffer);

      const checksumValue = encryptedData.toString('base64');

      return checksumValue.replace(/\n/g, '');
    } catch (error) {
      throw new Error(`Checksum generation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  public get apiKey(): UpiConfig {
    return oliveUpiConfig;
  }

  public genrateUniqueTxnId(): string {
    return CommonHelper.uniqueOliveUpiTransactionId();
  }

  public getUpiTimestamp(): string {
    return DateTime.now().toFormat('dd-MM-yyyy HH:mm:ss');
  }
}

export default new OliveService();
