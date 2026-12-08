import app from '@adonisjs/core/services/app';
import { type Admin, type Consumer, type EachMessagePayload } from 'kafkajs';
import { type KafkaGroupId } from '#contracts/enums/kafka_topic';
import { kafkaClient, kafkaConfig } from '#config/kafka';
import logger from '@adonisjs/core/services/logger';
import KafkaDeadLetter from '#models/kafka_dead_letter';

export abstract class BaseKafkaConsumer {
  private isInitialized = false;

  private readonly consumer: Consumer;

  private readonly admin: Admin;

  protected constructor(groupId: KafkaGroupId) {
    this.consumer = kafkaClient.consumer({
      groupId: groupId,
      sessionTimeout: kafkaConfig.consumer.sessionTimeout,
      retry: {},
    });
    this.admin = kafkaClient.admin();
  }

  // Override to subscribe to multiple topics — this is the real structural
  // difference from a single-topic-per-queue design: one consumer, N topics,
  // dispatched by topic in process().
  protected abstract get topics(): string[];

  protected abstract process(topic: string, payload: Record<string, unknown>): Promise<boolean>;

  protected get fromBeginning(): boolean {
    return false;
  }

  private canManageConnection(): boolean {
    return ['web', 'console'].includes(app.getEnvironment());
  }

  public async connect(): Promise<void> {
    if (this.isInitialized || !this.canManageConnection()) {
      return;
    }

    try {
      await this.consumer.connect();
      await this.admin.connect();

      await this.consumer.subscribe({
        topics: this.topics,
        fromBeginning: this.fromBeginning,
      });

      const meta = await this.admin.fetchTopicMetadata({ topics: this.topics });
      const maxPartitions = Math.max(...meta.topics.map((t) => t.partitions.length), 1);

      // The listener must be attached BEFORE run() — GROUP_JOIN fires as
      // part of run()'s own internal group-join/rebalance, so attaching it
      // afterwards races the event and can wait forever if the join already
      // happened by the time this promise is constructed.
      const groupJoined = new Promise<void>((resolve) => {
        const unsubscribe = this.consumer.on(this.consumer.events.GROUP_JOIN, () => {
          unsubscribe();
          resolve();
        });
      });

      await this.consumer.run({
        autoCommit: false,
        partitionsConsumedConcurrently: maxPartitions,
        eachMessage: (payload) => this.handleMessage(payload),
      });

      await groupJoined;

      this.isInitialized = true;
    } catch (error) {
      throw new Error('Failed to connect Kafka consumer', { cause: error });
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.isInitialized || !this.canManageConnection()) {
      return;
    }
    try {
      await this.consumer.disconnect();
      this.isInitialized = false;
    } catch (error) {
      throw new Error('Failed to disconnect Kafka consumer', { cause: error });
    }
  }

  // Records a failed message BEFORE committing its offset. A failure left
  // uncommitted-but-unrecorded used to be invisible twice over: nothing
  // durable showed it ever existed, AND the next message to succeed on this
  // same partition commits its own (later) offset regardless — which moves
  // the committed cursor past the failed one anyway, so on any future
  // restart the consumer resumes from that later point and the message is
  // gone forever either way. Recording it first, then committing, trades
  // that invisible loss for a durable, replayable row (see KafkaDeadLetter)
  // and keeps the partition (and every other topic multiplexed on this same
  // shared consumer) moving instead of stalling forever on one poison
  // message. The one exception: if the dead-letter write ITSELF fails (e.g.
  // DB down), don't commit — better to risk redelivering a duplicate once
  // the DB recovers than to lose the message with no record of it at all.
  private async recordFailureAndCommit(
    topic: string,
    partition: number,
    message: EachMessagePayload['message'],
    nextOffset: string,
    payload: Record<string, unknown>,
    errorDetails: string,
  ): Promise<void> {
    try {
      await KafkaDeadLetter.updateOrCreate({ topic, partition, offset: message.offset }, { payload, errorDetails });
    } catch (deadLetterError) {
      logger.error(
        { err: deadLetterError, topic, partition, offset: message.offset },
        `Failed to record dead letter for ${topic} — offset left uncommitted`,
      );
      return;
    }
    await this.consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
  }

  private async handleMessage({ topic, partition, message }: EachMessagePayload): Promise<void> {
    const raw = message.value?.toString();
    const nextOffset = (Number(message.offset) + 1).toString();
    if (!raw) {
      await this.consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
      return;
    }

    let parsed: Record<string, unknown> | undefined;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
      const processed = await this.process(topic, parsed);
      if (processed) {
        await this.consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
        return;
      }

      // Most handlers catch their own errors internally and return false
      // rather than throwing (see e.g. BookingPaymentCallbackHandler) —
      // a real, permanent failure reported this way used to be completely
      // invisible: never committed, never logged anywhere durable, retried
      // forever with no way to tell it apart from the one legitimate use of
      // false, genuine lock contention (see voucher_assignment_service.ts's
      // SKIP LOCKED check) — which would resolve itself on the very next
      // attempt anyway, and already has its own recovery path independent
      // of Kafka redelivery (its own durable queue-log row, picked up by a
      // dedicated CLI retry command). Treated the same as a thrown error
      // below: record, then commit, rather than let either case block this
      // partition forever.
      logger.error({ topic, partition, offset: message.offset }, `Handler returned false for ${topic}`);
      await this.recordFailureAndCommit(
        topic,
        partition,
        message,
        nextOffset,
        parsed,
        `Handler returned false for ${topic} — see application logs for the root cause`,
      );
    } catch (error) {
      logger.error(
        { err: error, topic, partition, offset: message.offset, raw },
        `Failed to process message on ${topic}`,
      );
      await this.recordFailureAndCommit(
        topic,
        partition,
        message,
        nextOffset,
        parsed ?? { raw },
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}
