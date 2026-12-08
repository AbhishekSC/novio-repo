import Base from '../base.js';
import { Validator } from './validator.js';

export type MixpanelEventType = {
  event: string;
  properties: Record<string, unknown>;
};

export type TriggerMixpanelEventRequestApiDataType = {
  event: string;
  properties: Record<string, unknown>;
};

type TriggerMixpanelEventApiResponseDataType = {
  status: string;
  code: string;
  num_records_imported: number;
};

export type TriggerMixpanelEventResponseDataType = {
  status: string;
  code: number;
  recordsImported: string;
};

export default class TriggerMixpanelEvent extends Base<
  MixpanelEventType,
  TriggerMixpanelEventRequestApiDataType,
  TriggerMixpanelEventApiResponseDataType,
  TriggerMixpanelEventResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return `import?strict=1&project_id=${this.projectId}`;
  }

  public requestKeyMap(): Record<keyof MixpanelEventType, keyof TriggerMixpanelEventRequestApiDataType> {
    return {
      event: 'event',
      properties: 'properties',
    };
  }

  public responseKeyMap(): Record<
    keyof TriggerMixpanelEventApiResponseDataType,
    keyof TriggerMixpanelEventResponseDataType
  > {
    return {
      status: 'status',
      code: 'code',
      num_records_imported: 'recordsImported',
    };
  }
}
