import axios from 'axios';
import env from '#start/env';
import { type MixPanelEventsEnum } from '#contracts/enums/analytics';

// Ported from customer-api's app/Libraries/MixPanel/Base.ts + TriggerEvent/index.ts,
// collapsed into one file. Deliberately NOT a duplicate of the full Base<> generic
// transpose/validator machinery — this service only ever sends one shape of event
// (MixPanel's import API already matches field-for-field), so the indirection buys
// nothing here. See onarrival_analytics_service.ts for why only this primitive
// (not MixPanel's 3,247-line index.ts dispatcher) was duplicated.
export type TriggerEventPayload = {
  event: MixPanelEventsEnum | string;
  properties: Record<string, unknown>;
};

class TriggerEvent {
  private get apiBaseUrl(): string {
    return 'https://api-in.mixpanel.com';
  }

  private get username(): string {
    return env.get('MP_USERNAME');
  }

  private get projectId(): string {
    return env.get('MP_PROJECT_ID');
  }

  private get authToken(): string {
    return Buffer.from(`${this.username}:`).toString('base64');
  }

  public async call(data: TriggerEventPayload): Promise<void> {
    const url = `${this.apiBaseUrl}/import?strict=1&project_id=${this.projectId}`;
    await axios.post(url, [data], {
      headers: {
        'authorization': `Basic ${this.authToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });
  }
}

export default new TriggerEvent();
