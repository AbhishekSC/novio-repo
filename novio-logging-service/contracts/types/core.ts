import { type KafkaMessageFailureReasonEnum } from '#contracts/enums/kafka';
import { type ServiceEnum } from '#contracts/enums/service';

export interface KafkaLogPayload {
  eventId?: string;
  producedAt: string;
  service: string;
  logType: string;
  novioCode: string;
  identifier: string;
  status: string;
  errorMessage?: string | null;
  responseTime?: number;
  request?: Record<string, unknown>;
  response?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface KafkaApplicationLogPayload {
  eventId?: string;
  producedAt: string;
  service: ServiceEnum.ApplicationService | string;
  platform: string;
  level: string;
  novioCode?: string;
  identifier: string;
  status: string;
  errorMessage?: string | null;
  responseTime?: number;
  request?: Record<string, unknown>;
  response?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

/**
 * Shared shape for all Novio service log rows in ClickHouse.
 * Maps directly to the ClickHouse table columns.
 */
export interface ServiceLogRow {
  event_id: string;
  produced_at: string;
  log_type: string;
  novio_code: string;
  identifier: string;
  status: string;
  error_message: string;
  response_time: number;
  request: string;
  response: string;
  metadata: Record<string, unknown>;
  ingested_at: string;
}

export interface ApplicationLogRow {
  event_id: string;
  novio_code: string;
  platform: string;
  level: string;
  identifier: string;
  status: string;
  error_message: string;
  response_time: number;
  request: string;
  response: string;
  metadata: Record<string, unknown>;
  produced_at: string;
  ingested_at: string;
}

export interface DlqMessage {
  originalTopic: string;
  reason: KafkaMessageFailureReasonEnum;
  payload: unknown;
  error?: string;
  failedAt: string;
  attempts?: number;
}

export interface KafkaTopicHandler {
  readonly topic: string;
  process(payload: NovioLoggingPayload): Promise<boolean>;
}

type ServicePayloadMap = {
  [ServiceEnum.UpiService]: KafkaLogPayload & { service: ServiceEnum.UpiService };
  [ServiceEnum.NotificationService]: KafkaLogPayload & { service: ServiceEnum.NotificationService };
  [ServiceEnum.CoreService]: KafkaLogPayload & { service: ServiceEnum.CoreService };
  [ServiceEnum.ApplicationService]: KafkaApplicationLogPayload & {
    service: ServiceEnum.ApplicationService;
  };
};

export type NovioLoggingPayload =
  | ServicePayloadMap[keyof ServicePayloadMap]
  | (KafkaLogPayload & { service: string })
  | (KafkaApplicationLogPayload & { service: string });
