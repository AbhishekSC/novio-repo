import { type NotificationChannelEnum, type NotificationTypeEnum } from '#contracts/enums/kafka_topic';
import type { NotificationData } from '#services/firebase_notification_service';

export type MixpanelEventType = {
  event: string;
  properties: Record<string, unknown>;
};

export type MixpanelEventProfileType = {
  distinctId: string;
  profileData: Record<string, unknown>;
};

export type CleverTapEventType = {
  type?: NotificationTypeEnum;
  timestamp: number;
  identity: string;
  eventName: string;
  eventData: Record<string, unknown>;
};

export type CleverTapEventProfileType = {
  type?: NotificationTypeEnum;
  timestamp: number;
  identity: string;
  profileData: Record<string, unknown>;
};

interface ChannelPayloadMap {
  [NotificationChannelEnum.FIREBASE]: NotificationData;
  [NotificationChannelEnum.CLEVER_TAP]: {
    eventPayload?: CleverTapEventType;
    profilePayload?: CleverTapEventProfileType;
  };
  [NotificationChannelEnum.MIX_PANEL]: {
    eventPayload?: MixpanelEventType;
    profilePayload?: MixpanelEventProfileType;
  };
}

type NotificationChannel = keyof ChannelPayloadMap;

export interface RetryMetadata {
  attempt: number;
  maxAttempts: number;
  lastAttemptedAt?: number;
  nextRetryAt?: number;
  lastError?: {
    message: string;
    code?: string;
    retryable: boolean;
  };
}

export type NotificationEnvelope<TChannel extends NotificationChannel> = {
  eventId: string;
  idempotencyKey: string;
  novioCode: string;
  channel: TChannel;
  notificationCode: string;
  timestamp: number;
  version: 1;
  payload: ChannelPayloadMap[TChannel];
  retry?: RetryMetadata;
};

export type NotificationMessage = {
  [K in NotificationChannel]: NotificationEnvelope<K>;
}[NotificationChannel];

export type CountType = {
  count: number;
};
