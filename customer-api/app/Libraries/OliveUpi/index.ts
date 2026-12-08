import { createHash, createCipheriv } from 'crypto';
import Customer from 'App/Models/Customer';
import GenerateTokenService, { GenerateTokenRequestDataType, GenerateTokenResponseDataType } from './GenerateToken';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { OliveUpiStepEnum } from './contract/enums';
import OliveUpiRequestResponseLog from 'App/Models/OliveUpiRequestResponseLog';
import Env from '@ioc:Adonis/Core/Env';
import { OliveUpiConfig } from 'App/Libraries/OliveUpi/contract/types';
import Config from '@ioc:Adonis/Core/Config';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import { OliveUpiResponseParamsType } from 'Contracts/types/OliveUpi';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';

const OliveUpiCodeMapping = {
  [OliveUpiStepEnum.GENERATE_TOKEN]: MonitoringCode.OLIVE_UPI_GENERATE_TOKEN,
};

class OliveService {
  public get sslKey(): string {
    return Env.get('OLIVE_SSL_KEY');
  }

  public get productionKeys(): OliveUpiResponseParamsType {
    return {
      handler: '@nvdcb',
      baseUrl: 'https://upitpap.dcbbank.com/',
      sslKey: this.sslKey,
      env: 'PROD',
      debug: false,
      sslEnable: false,
    };
  }

  public get uatKeys(): OliveUpiResponseParamsType {
    return {
      handler: '@nvdcb',
      baseUrl: 'https://upitpapuat.dcbbank.com/',
      sslKey: this.sslKey,
      env: 'UAT',
      debug: true,
      sslEnable: false,
    };
  }

  public getconfigKeys(): OliveUpiResponseParamsType {
    return Utils.isProduction() ? this.productionKeys : this.uatKeys;
  }

  private getOliveUpiApiCode(step: OliveUpiStepEnum): MonitoringCode {
    return OliveUpiCodeMapping[step];
  }

  public async generateToken(customer: Customer): Promise<{
    status: ResponseStatusEnum;
    request?: GenerateTokenRequestDataType;
    response?: GenerateTokenResponseDataType;
  }> {
    const { oliveMerchantId, oliveMerchantChannelId, oliveSubMerchantId, oliveMccCode } = this.apiKey;

    const timestamp = this.getUpiTimestamp();
    const uniqueTransactionId = await this.genrateUniqueTxnId();
    const uniqueCustomerId = customer.code;
    const mobile = customer.mobile?.mobile?.toString();

    const merchantChecksum = await this.generateChecksum(
      customer.email,
      uniqueCustomerId,
      timestamp,
      mobile,
      uniqueTransactionId,
    );

    const generateTokenRequest: GenerateTokenRequestDataType = {
      mobile,
      email: customer.email,
      merchantId: oliveMerchantId,
      merchantChannelId: oliveMerchantChannelId,
      subMerchantId: oliveSubMerchantId,
      mccCode: oliveMccCode,
      uniqueCustomerId,
      timestamp,
      uniqueTransactionId,
      merchantChecksum,
    };

    const step = OliveUpiStepEnum.GENERATE_TOKEN;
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

      await OliveUpiRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request: {
          phone: generateTokenRequest.mobile,
          email: generateTokenRequest.email,
          customerId: generateTokenRequest.uniqueCustomerId,
          uniqueTxnId: generateTokenRequest.uniqueTransactionId,
        },
        ...generateTokenResponse,
      });

      const code = this.getOliveUpiApiCode(step);
      const isSuccessResponse = generateTokenResponse?.response?.result?.toLowerCase() === 'success';

      MonitoringService.logMetric({
        code,
        responseTime,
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

      return {
        status: ResponseStatusEnum.SUCCESS,
        request: generateTokenRequest,
        response: tokenResponse as GenerateTokenResponseDataType,
      };
    } catch (error) {
      await this.storeError({
        customerId: customer.id,
        step,
        responseTime,
        request: {
          phone: generateTokenRequest.mobile,
          email: generateTokenRequest.email,
          customerId: generateTokenRequest.uniqueCustomerId,
          uniqueTxnId: generateTokenRequest.uniqueTransactionId,
        },
        error,
      });

      return {
        status: ResponseStatusEnum.FAILED,
      };
    }
  }

  private async storeError({
    error,
    customerId,
    step,
    responseTime,
    request,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    customerId: number;
    step: OliveUpiStepEnum;
    responseTime?: number;
    request: object;
  }): Promise<void> {
    await OliveUpiRequestResponseLog.validateCreate({
      customerId,
      step,
      request,
      errorDetails: {
        error: Utils.collectionToString(error),
      },
    });

    const code = this.getOliveUpiApiCode(step);
    MonitoringService.logMetric({ code, status: 'error', error, responseTime });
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
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }

  private getSecretKey(): string {
    const secretKey = Env.get('OLIVE_SECRET_KEY');
    if (!secretKey) {
      throw new Error('Secret key not found in environment variables.');
    }
    return secretKey;
  }

  public async generateChecksum(
    email: string,
    uniqueCustomerId: string,
    timestamp: string,
    mobile: string,
    uniqueTransactionId: string,
  ): Promise<string> {
    const { oliveMerchantId, oliveMerchantChannelId, oliveSubMerchantId, oliveMccCode } = this.apiKey;
    try {
      const checksumInput = [
        email || '',
        oliveMerchantId || '',
        oliveMerchantChannelId || '',
        oliveSubMerchantId || '',
        oliveMccCode || '',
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
      return '';
    }
  }

  public get apiKey(): OliveUpiConfig {
    return Config.get('oliveUpi');
  }

  public async genrateUniqueTxnId(): Promise<string> {
    return Utils.uniqueOliveUpiTransactionId();
  }

  public getUpiTimestamp(): string {
    return DateTime.now().toFormat('dd-MM-yyyy HH:mm:ss');
  }
}

export default new OliveService();
