import { test } from '@japa/runner';
import assert from 'node:assert/strict';
import axios from 'axios';
import Base from '#libraries/olive/base';
import CommonHelper from '#helpers/common';

type RequestInput = { name: string; count: number; defaulted: string };
type ApiRequest = { customerName: string; count: number; defaulted: string };
type ApiResponse = { customer_name: string; status: string };
type ResponseOutput = { customerName: string; status: string; processed?: boolean };

class TestOliveBase extends Base<RequestInput, ApiRequest, ApiResponse, ResponseOutput> {
  public responseData: unknown = { customer_name: 'Customer', status: 'success' };

  public requestKeyMap(): Record<keyof RequestInput, keyof ApiRequest> {
    return { name: 'customerName', count: 'count', defaulted: 'defaulted' };
  }

  public responseKeyMap(): Record<keyof ApiResponse, keyof ResponseOutput> {
    return { customer_name: 'customerName', status: 'status' };
  }

  public get defaultRequestData(): Partial<RequestInput> {
    return { defaulted: 'yes' };
  }

  public get serviceEndpoint(): string {
    return '/test';
  }

  public processRequestBeforeQuery(data: Partial<ApiRequest>): Record<string, unknown> {
    return { ...data, touched: true };
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return { ...data, status: 'processed' };
  }

  public processResponseAfterTranspose(data: Partial<ResponseOutput>): Partial<ResponseOutput> {
    return { ...data, processed: true };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async postQuery(): Promise<any> {
    return { data: this.responseData };
  }
}

class TestOliveHttpBase extends Base<RequestInput, ApiRequest, ApiResponse, ResponseOutput> {
  public requestKeyMap(): Record<keyof RequestInput, keyof ApiRequest> {
    return { name: 'customerName', count: 'count', defaulted: 'defaulted' };
  }

  public responseKeyMap(): Record<keyof ApiResponse, keyof ResponseOutput> {
    return { customer_name: 'customerName', status: 'status' };
  }

  public get serviceEndpoint(): string {
    return '/http-test';
  }
}

test.group('Olive Base', () => {
  test('validates, maps request/response keys, applies defaults, and records raw values', async () => {
    const validatorCalls: Array<Partial<RequestInput>> = [];
    const service = new TestOliveBase({
      validate: async (data: Partial<RequestInput>): Promise<Partial<RequestInput>> => {
        validatorCalls.push(data);
        return data;
      },
    });

    const response = await service.call({ name: 'Customer', count: 2 });

    assert.equal(service.hasValidator, true);
    assert.equal(service.apiEndpointUrl.endsWith('/test'), true);
    assert.deepEqual(validatorCalls, [{ name: 'Customer', count: 2, defaulted: 'yes' }]);
    assert.deepEqual(JSON.parse(response.requestRaw), {
      customerName: 'Customer',
      count: 2,
      defaulted: 'yes',
      touched: true,
    });
    assert.equal(response.responseRaw, JSON.stringify({ customer_name: 'Customer', status: 'success' }));
    assert.deepEqual(response.response, {
      customerName: 'Customer',
      status: 'processed',
      processed: true,
    });
  });

  test('returns empty transposed response for string response bodies and skips validation without validator', async () => {
    const service = new TestOliveBase();
    service.responseData = 'plain-response';

    const response = await service.call({ name: 'Customer', count: 2 });

    assert.equal(service.hasValidator, false);
    assert.equal(response.responseRaw, 'plain-response');
    assert.deepEqual(response.response, {});
  });

  test('uses production endpoint and returns axios error response from postQuery', async () => {
    const axiosStub = axios as unknown as {
      post: (url: string, data: Record<string, unknown>, options: Record<string, unknown>) => Promise<unknown>;
    };
    const originalPost = axiosStub.post;
    const originalIsProduction = CommonHelper.isProduction;
    const service = new TestOliveHttpBase();

    try {
      CommonHelper.isProduction = (): boolean => true;
      axiosStub.post = async (): Promise<unknown> => {
        throw { response: { data: { error: 'failed' }, status: 503 } };
      };

      assert.equal(service.apiBaseUrl, 'https://upitpap.dcbbank.com/v1/v2');
      assert.equal(service.apiEndpointUrl, 'https://upitpap.dcbbank.com/v1/v2/http-test');
      assert.deepEqual(await service.postQuery({ hello: 'world' }), {
        data: { error: 'failed' },
        status: 503,
      });
    } finally {
      axiosStub.post = originalPost;
      CommonHelper.isProduction = originalIsProduction;
    }
  });
});
