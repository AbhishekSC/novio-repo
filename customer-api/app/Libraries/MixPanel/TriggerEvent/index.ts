import Base from '../Base';
import { MixPanelEventsEnum } from '../contract/enums';
import Validator from './Validator';

export type TriggerEventRequestDataType = {
  event: MixPanelEventsEnum | string;
  properties: Record<string, unknown>;
};

export type TriggerEventRequestApiDataType = {
  event: MixPanelEventsEnum | string;
  properties: Record<string, unknown>;
};

type TriggerEventApiResponseDataType = {
  status: string;
  code: string;
  num_records_imported: number;
};

export type TriggerEventResponseDataType = {
  status: string;
  code: number;
  recordsImported: string;
};

export default class TriggerEvent extends Base<
  TriggerEventRequestDataType,
  TriggerEventRequestApiDataType,
  TriggerEventApiResponseDataType,
  TriggerEventResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return `import?strict=1&project_id=${this.projectId}`;
  }

  public requestKeyMap(): Record<keyof TriggerEventRequestDataType, keyof TriggerEventRequestApiDataType> {
    return {
      event: 'event',
      properties: 'properties',
    };
  }

  public responseKeyMap(): Record<keyof TriggerEventApiResponseDataType, keyof TriggerEventResponseDataType> {
    return {
      status: 'status',
      code: 'code',
      num_records_imported: 'recordsImported',
    };
  }
}
