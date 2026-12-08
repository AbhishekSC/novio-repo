import { test } from '@japa/runner';
import axios, { type AxiosResponse } from 'axios';
import CleverTapBase from '#libraries/clevertap/base';
import MixpanelBase from '#libraries/mixpanel/base';
import UploadEventService from '#libraries/clevertap/trigger_event/base';
import UploadProfileService from '#libraries/clevertap/trigger_profile/base';
import TriggerMixpanelEvent from '#libraries/mixpanel/trigger_event/base';
import UploadMixpanelProfile from '#libraries/mixpanel/trigger_profile/base';
import { NotificationTypeEnum } from '#libraries/clevertap/contracts/enum/index';

type SimpleRequest = {
  foo?: string;
  keep?: string;
};

type SimpleApiRequest = {
  apiFoo?: string;
  keep?: string;
};

type SimpleApiResponse = {
  apiStatus?: string;
};

type SimpleResponse = {
  status?: string;
  after?: boolean;
};

class TestCleverTapBase extends CleverTapBase<SimpleRequest, SimpleApiRequest, SimpleApiResponse, SimpleResponse> {
  protected defaultResponseData = { status: 'default' };

  public get serviceEndpoint(): string {
    return 'test-endpoint';
  }

  public get defaultRequestData(): Partial<SimpleRequest> {
    return { foo: 'default-foo' };
  }

  public requestKeyMap(): Record<keyof SimpleRequest, keyof SimpleApiRequest> {
    return {
      foo: 'apiFoo',
      keep: 'keep',
    };
  }

  public responseKeyMap(): Record<keyof SimpleApiResponse, keyof SimpleResponse> {
    return {
      apiStatus: 'status',
    };
  }

  public processRequestBeforeQuery(data: Partial<SimpleApiRequest>): Record<string, unknown> {
    return { wrapped: data };
  }

  public processResponseBeforeTranspose(data: Partial<SimpleApiResponse>): Partial<SimpleApiResponse> {
    return { apiStatus: data.apiStatus?.toUpperCase() };
  }

  public processResponseAfterTranspose(data: Partial<SimpleResponse>): Partial<SimpleResponse> {
    return { ...data, after: true };
  }
}

class TestMixpanelBase extends MixpanelBase<SimpleRequest, SimpleApiRequest, SimpleApiResponse, SimpleResponse> {
  public get serviceEndpoint(): string {
    return 'test-endpoint';
  }

  public get defaultRequestData(): Partial<SimpleRequest> {
    return { foo: 'default-foo' };
  }

  public requestKeyMap(): Record<keyof SimpleRequest, keyof SimpleApiRequest> {
    return {
      foo: 'apiFoo',
      keep: 'keep',
    };
  }

  public responseKeyMap(): Record<keyof SimpleApiResponse, keyof SimpleResponse> {
    return {
      apiStatus: 'status',
    };
  }

  public processRequestBeforeQuery(data: Partial<SimpleApiRequest>): Record<string, unknown> {
    return { wrapped: data };
  }
}

test.group('Library base clients', (group) => {
  const originalAxiosPost = axios.post;

  group.teardown(() => {
    axios.post = originalAxiosPost;
  });

  test('should expose CleverTap concrete base mappings and defaults', ({ assert }) => {
    const eventService = new UploadEventService();
    const profileService = new UploadProfileService();

    assert.deepEqual(eventService.defaultRequestData, { type: NotificationTypeEnum.EVENT });
    assert.deepEqual(profileService.defaultRequestData, { type: NotificationTypeEnum.PROFILE });
    assert.equal(eventService.serviceEndpoint, '1/upload');
    assert.equal(profileService.serviceEndpoint, '1/upload');
    assert.deepEqual(eventService.processRequestBeforeQuery({ ts: 1, evtName: 'login' }), {
      d: [{ ts: 1, evtName: 'login' }],
    });
    assert.deepEqual(profileService.processRequestBeforeQuery({ ts: 1, identity: 'abc' }), {
      d: [{ ts: 1, identity: 'abc' }],
    });
  });

  test('should execute CleverTap base call with validation, transpose, and response hooks', async ({ assert }) => {
    const service = new TestCleverTapBase({
      async validate(data: SimpleRequest): Promise<SimpleRequest> {
        return { ...data, keep: 'validated' };
      },
    });

    service.query = (async (data: Record<string, unknown>) => {
      return {
        data: { apiStatus: `${(data.wrapped as Record<string, unknown>).apiFoo}-ok` },
      } as AxiosResponse;
    }) as typeof service.query;

    const response = await service.call({ keep: 'input' });

    assert.deepEqual(JSON.parse(response.requestRaw), {
      wrapped: { keep: 'validated', apiFoo: 'default-foo' },
    });
    assert.equal(response.responseRaw, JSON.stringify({ apiStatus: 'default-foo-ok' }));
    assert.deepEqual(response.response, { status: 'DEFAULT-FOO-OK', after: true });
  });

  test('should return default CleverTap response object for string payloads', async ({ assert }) => {
    const service = new TestCleverTapBase();
    service.query = (async () => {
      return { data: 'accepted' } as AxiosResponse;
    }) as typeof service.query;

    const response = await service.call({ foo: 'x' });

    assert.equal(response.responseRaw, 'accepted');
    assert.deepEqual(response.response, { status: 'default' });
  });

  test('should return axios error response from CleverTap base query', async ({ assert }) => {
    const service = new TestCleverTapBase();
    const errorResponse = { data: { failed: true }, status: 400 } as AxiosResponse;

    axios.post = (async () => {
      const error = new Error('request failed') as Error & {
        isAxiosError: boolean;
        response: AxiosResponse;
      };
      error.isAxiosError = true;
      error.response = errorResponse;
      throw error;
    }) as typeof axios.post;

    const response = await service.query({ hello: 'world' });

    assert.equal(response, errorResponse);
  });

  test('should expose Mixpanel concrete base mappings and endpoints', ({ assert }) => {
    const eventService = new TriggerMixpanelEvent();
    const profileService = new UploadMixpanelProfile();

    assert.include(eventService.serviceEndpoint, 'import?strict=1&project_id=');
    assert.equal(profileService.serviceEndpoint, 'engage');
    assert.deepEqual(eventService.requestKeyMap(), {
      event: 'event',
      properties: 'properties',
    });
    assert.deepEqual(profileService.requestKeyMap(), {
      token: '$token',
      distinctId: '$distinct_id',
      profileData: '$set',
    });
  });

  test('should execute Mixpanel base call with validation and transpose', async ({ assert }) => {
    const service = new TestMixpanelBase({
      async validate(data: SimpleRequest): Promise<SimpleRequest> {
        return { ...data, keep: 'validated' };
      },
    });

    service.query = (async () => {
      return {
        data: { apiStatus: 'accepted' },
      } as AxiosResponse;
    }) as typeof service.query;

    const response = await service.call({ keep: 'input' });

    assert.deepEqual(JSON.parse(response.requestRaw), {
      wrapped: { keep: 'validated', apiFoo: 'default-foo' },
    });
    assert.equal(response.responseRaw, JSON.stringify({ apiStatus: 'accepted' }));
    assert.deepEqual(response.response, { status: 'accepted' });
  });

  test('should return empty Mixpanel response object for string payloads', async ({ assert }) => {
    const service = new TestMixpanelBase();
    service.query = (async () => {
      return { data: 'queued' } as AxiosResponse;
    }) as typeof service.query;

    const response = await service.call({ foo: 'x' });

    assert.equal(response.responseRaw, 'queued');
    assert.deepEqual(response.response, {});
  });

  test('should send Mixpanel requests with basic auth and array payload', async ({ assert }) => {
    const service = new TestMixpanelBase();
    let calledUrl = '';
    let calledData: unknown;
    let calledHeaders: Record<string, string> | undefined;

    axios.post = (async (url: string, data: unknown, options?: { headers?: Record<string, string> }) => {
      calledUrl = url;
      calledData = data;
      calledHeaders = options?.headers;
      return { data: { ok: true } } as AxiosResponse;
    }) as typeof axios.post;

    await service.query({ hello: 'world' });

    assert.equal(calledUrl, service.apiEndpointUrl);
    assert.deepEqual(calledData, [{ hello: 'world' }]);
    assert.equal(calledHeaders?.['Content-Type'], 'application/json');
    assert.match(calledHeaders?.authorization || '', /^Basic\s+/);
  });

  test('should return axios error response from Mixpanel base query', async ({ assert }) => {
    const service = new TestMixpanelBase();
    const errorResponse = { data: { failed: true }, status: 401 } as AxiosResponse;

    axios.post = (async () => {
      const error = new Error('request failed') as Error & {
        isAxiosError: boolean;
        response: AxiosResponse;
      };
      error.isAxiosError = true;
      error.response = errorResponse;
      throw error;
    }) as typeof axios.post;

    const response = await service.query({ hello: 'world' });

    assert.equal(response, errorResponse);
  });
});
