export interface KafkaTopicHandler {
  readonly topic: string;
  process(payload: Record<string, unknown>): Promise<boolean>;
}
