import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import OliveService from '#libraries/olive/index';
import GenerateTokenService, { type GenerateTokenRequestDataType } from '#libraries/olive/generate-token/index';
import { ResponseStatusEnum } from '#libraries/olive/contract/enum/index';
import { AppPlatform } from '#contracts/enums/kafka_topic';
import CommonHelper from '#helpers/common';
import MonitoringService, { type MetricType } from '#services/monitoring_service';

type OliveServiceInternals = {
  generateChecksum: (...args: string[]) => Promise<string>;
};

test.group('OliveService', (group) => {
  const oliveServiceInternals = OliveService as unknown as OliveServiceInternals;
  const originalIsProduction = CommonHelper.isProduction;
  const originalGenerateUniqueTxnId = OliveService.genrateUniqueTxnId;
  const originalGetUpiTimestamp = OliveService.getUpiTimestamp;
  const originalGenerateChecksum = oliveServiceInternals.generateChecksum;
  const originalGenerateTokenCall = GenerateTokenService.prototype.call;
  const originalLogMetric = MonitoringService.logMetric;

  group.each.setup(() => {
    return (): void => {
      CommonHelper.isProduction = originalIsProduction;
      OliveService.genrateUniqueTxnId = originalGenerateUniqueTxnId;
      OliveService.getUpiTimestamp = originalGetUpiTimestamp;
      oliveServiceInternals.generateChecksum = originalGenerateChecksum;
      GenerateTokenService.prototype.call = originalGenerateTokenCall;
      MonitoringService.logMetric = originalLogMetric;
    };
  });

  test('resolves environment config keys, app ids, api key, timestamp, and transaction id helpers', async () => {
    CommonHelper.isProduction = (): boolean => false;
    assert.equal(OliveService.getconfigKeys().env, 'UAT');
    assert.equal(OliveService.getAppId(AppPlatform.IOS), 'com.olive.dcb');

    CommonHelper.isProduction = (): boolean => true;
    assert.equal(OliveService.getconfigKeys().env, 'PROD');
    assert.equal(OliveService.getAppId(AppPlatform.IOS), 'com.novio.customer.ios');
    assert.equal(OliveService.getAppId(AppPlatform.ANDROID), 'com.novio.customer');

    assert.equal(typeof OliveService.apiKey.merchantId, 'string');
    assert.equal(OliveService.genrateUniqueTxnId().length, 35);
    assert.match(OliveService.getUpiTimestamp(), /^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/);
  });

  test('generateToken returns success response and logs success metric', async () => {
    const callRequests: GenerateTokenRequestDataType[] = [];
    const metrics: MetricType[] = [];
    OliveService.genrateUniqueTxnId = (): string => '12345678901234567890123456789012345';
    OliveService.getUpiTimestamp = (): string => '29-07-2026 10:00:00';
    oliveServiceInternals.generateChecksum = async (): Promise<string> => 'checksum';
    GenerateTokenService.prototype.call = async function (request: Partial<GenerateTokenRequestDataType>) {
      callRequests.push(request as GenerateTokenRequestDataType);
      return {
        requestRaw: '{}',
        responseRaw: '{}',
        responseTime: 25,
        response: {
          code: '00',
          result: 'SUCCESS',
          data: { merchantauthtoken: 'auth-token', checkSum: 'bank-checksum' },
        },
      };
    } as never;
    MonitoringService.logMetric = async (metric): Promise<void> => {
      metrics.push(metric);
    };

    const result = await OliveService.generateToken({
      novioCode: 'NOVIO020',
      mobile: '9876543210',
    });

    assert.equal(result.status, ResponseStatusEnum.SUCCESS);
    assert.equal(result.request?.uniqueTransactionId, '12345678901234567890123456789012345');
    assert.equal(result.response?.data.merchantauthtoken, 'auth-token');
    assert.equal(callRequests[0].merchantChecksum, 'checksum');
    assert.equal(metrics[0].status, 'success');
    assert.equal(metrics[0].responseTime, 25);
  });

  test('generateToken returns failed when response data is missing or service throws', async () => {
    const metrics: MetricType[] = [];
    OliveService.genrateUniqueTxnId = (): string => '22345678901234567890123456789012345';
    OliveService.getUpiTimestamp = (): string => '29-07-2026 10:00:00';
    oliveServiceInternals.generateChecksum = async (): Promise<string> => 'checksum';
    MonitoringService.logMetric = async (metric): Promise<void> => {
      metrics.push(metric);
    };

    GenerateTokenService.prototype.call = async function () {
      return {
        requestRaw: '{}',
        responseRaw: '{}',
        responseTime: 30,
        response: {
          code: '99',
          result: 'FAILURE',
        },
      };
    } as never;

    const missingDataResult = await OliveService.generateToken({
      novioCode: 'NOVIO021',
      mobile: '9876543210',
    });
    assert.equal(missingDataResult.status, ResponseStatusEnum.FAILED);
    assert.equal(metrics[0].status, 'error');

    GenerateTokenService.prototype.call = async function () {
      throw new Error('bank unavailable');
    } as never;

    const thrownResult = await OliveService.generateToken({
      novioCode: 'NOVIO022',
      mobile: '9876543210',
    });
    assert.equal(thrownResult.status, ResponseStatusEnum.FAILED);
    assert.equal(metrics[1].status, 'error');
  });
});

test.group('GenerateTokenService', () => {
  test('exposes request and response maps with service endpoint', () => {
    const service = new GenerateTokenService();

    assert.deepEqual(service.requestKeyMap(), {
      email: 'emailId',
      merchantId: 'merchId',
      merchantChannelId: 'merchChanId',
      subMerchantId: 'submerchantid',
      mccCode: 'mcccode',
      uniqueCustomerId: 'unqCustId',
      timestamp: 'timestamp',
      mobile: 'mobilenumber',
      uniqueTransactionId: 'unqTxnId',
      merchantChecksum: 'merchChecksum',
    });
    assert.deepEqual(service.responseKeyMap(), {
      code: 'code',
      result: 'result',
      data: 'data',
    });
    assert.equal(service.serviceEndpoint, '/sdk/servertoken');
  });
});
