import { type NotificationChannelEnum } from '#contracts/enums/kafka_topic';
import { type CleverTapEventType } from '#libraries/clevertap/trigger_event/base';
import { type CleverTapEventProfileType } from '#libraries/clevertap/trigger_profile/base';

import { type FirebaseRequestPayload } from '#libraries/firebase/index';
import { type MixpanelEventType } from '#libraries/mixpanel/trigger_event/base';
import { type MixpanelEventProfileType } from '#libraries/mixpanel/trigger_profile/base';
import { type SmsRequestPayload } from '#libraries/sms/index';
import { type EmailRequestPayload } from '#libraries/email/index';
import { type WhatsappRequestPayload } from '#libraries/whatsapp/index';
import { type WhatsappOptinPayload } from '#kafkaHandler/whatsapp_optin_consumer_handler';
import { type DateTime } from 'luxon';

interface ChannelPayloadMap {
  [NotificationChannelEnum.FIREBASE]: FirebaseRequestPayload;
  [NotificationChannelEnum.CLEVER_TAP]: {
    eventPayload?: CleverTapEventType;
    profilePayload?: CleverTapEventProfileType;
  };
  [NotificationChannelEnum.MIX_PANEL]: {
    eventPayload?: MixpanelEventType;
    profilePayload?: MixpanelEventProfileType;
  };
  [NotificationChannelEnum.SMS]: SmsRequestPayload;
  [NotificationChannelEnum.EMAIL]: EmailRequestPayload;
  [NotificationChannelEnum.WHATSAPP]: WhatsappRequestPayload;
  [NotificationChannelEnum.WHATSAPP_OPTIN]: WhatsappOptinPayload;
}

type NotificationChannel = keyof ChannelPayloadMap;

export type NotificationAttemptEntry = {
  retryCount: number;
  nextRetryAt: DateTime;
  error: {
    message: string;
    stack: string;
  };
};

export interface RetryMetadata {
  retryCount: number;
  nextRetryAt?: number;
  meta: NotificationAttemptEntry[];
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
