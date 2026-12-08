import axios from 'axios';
import env from '#start/env';
import { type CleverTapEventEnum, CleverTapTypeEnum } from '#contracts/enums/analytics';

// Ported from customer-api's app/Libraries/CleverTap/Base.ts + uploadEvent/index.ts,
// collapsed into one file — same reasoning as mixpanel/trigger_event.ts: no need
// for the generic Base<> transpose layer when there's exactly one event shape.
export type UploadEventPayload = {
  identity: string;
  eventName: CleverTapEventEnum | string;
  eventData: Record<string, unknown>;
};

class UploadEvent {
  private get apiBaseUrl(): string {
    return 'https://in1.api.clevertap.com';
  }

  public async call(data: UploadEventPayload): Promise<void> {
    const url = `${this.apiBaseUrl}/1/upload`;
    const body = {
      d: [
        {
          type: CleverTapTypeEnum.EVENT,
          ts: Math.floor(Date.now() / 1000),
          identity: data.identity,
          evtName: data.eventName,
          evtData: data.eventData,
        },
      ],
    };
    await axios.post(url, body, {
      headers: {
        'X-CleverTap-Account-Id': env.get('CLEVERTAP_ACCOUNT_ID'),
        'X-CleverTap-Passcode': env.get('CLEVERTAP_PASSCODE'),
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });
  }
}

export default new UploadEvent();
