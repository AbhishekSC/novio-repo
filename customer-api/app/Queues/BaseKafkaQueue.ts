import Application from '@ioc:Adonis/Core/Application';
import Config from '@ioc:Adonis/Core/Config';
import Event from '@ioc:Adonis/Core/Event';
import { Admin, Consumer, EachMessagePayload, Kafka, LogEntry, Producer } from 'kafkajs';
import _ from 'lodash';
import { KafkaErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import Utils from 'App/Utils/Utils';

export abstract class BaseKafkaQueue<T extends Record<string, unknown>> {
  private isProducerInitialized = false;

  private isConsumerInitialized = false;

  private _kafka: Kafka;

  private _producer: Producer;

  private _consumer: Consumer;

  private _admin: Admin;

  constructor() {
    const config = Config.get('kafka');

    this._kafka = new Kafka({
      clientId: config.clientId,
      brokers: config.brokerList.split(','),
      ssl: Utils.isProduction(),
      logCreator:
        () =>
        (entry: LogEntry): void => {
          entry.log.code = this.getErrorCode(entry);
          Event.emit('log-object', { error: entry.log, context: 'kafka', message: 'kafka-log' });
        },
    });

    this._producer = this._kafka.producer();

    this._admin = this._kafka.admin();

    if (Application.environment === 'web') {
      const FIVE_MINUTES = 1000 * 60 * 5;
      this._consumer = this._kafka.consumer({ groupId: this.groupId, sessionTimeout: FIVE_MINUTES });
    }
  }

  public async connectProducer(): Promise<void> {
    if (this.isProducerInitialized) {
      return;
    }

    try {
      await this._producer.connect();
      this.isProducerInitialized = true;
    } catch (error) {
      throw 'An error occured while connecting producer from queue';
    }
  }

  public async disconnectProducer(): Promise<void> {
    if (!this.isProducerInitialized) {
      return;
    }

    try {
      await this._producer.disconnect();
      this.isProducerInitialized = false;
    } catch (error) {
      throw 'An error occured while disconnecting producer from queue';
    }
  }

  public async connectConsumer(): Promise<void> {
    if (this.isConsumerInitialized) {
      return;
    }

    try {
      if (Application.environment === 'web') {
        await this._consumer.connect();
        await this._consumer.subscribe({ topics: [this.topic], fromBeginning: true });

        const topicMetaData = await this._admin.fetchTopicMetadata({ topics: [this.topic] });
        const numberOfPartitions = topicMetaData.topics?.[0].partitions?.length ?? 1;

        await this._consumer.run({
          autoCommit: false,
          partitionsConsumedConcurrently: numberOfPartitions,
          eachMessage: (payload) => this.consumerMessageHandler(payload),
        });
      }

      this.isConsumerInitialized = true;
    } catch (error) {
      throw 'An error occured while connecting consumer from queue';
    }
  }

  public async disconnectConsumer(): Promise<void> {
    if (!this.isConsumerInitialized) {
      return;
    }

    try {
      if (Application.environment === 'web') {
        await this._consumer.disconnect();
      }
      this.isConsumerInitialized = false;
    } catch (error) {
      throw 'An error occured while disconnecting consumer from queue';
    }
  }

  protected async add(message: T): Promise<void> {
    await this.connectProducer();
    await this.connectConsumer();

    const messages = [
      {
        value: JSON.stringify(message),
      },
    ];
    await this._producer.send({ topic: this.topic, messages });
  }

  protected abstract process(payload: T): Promise<boolean>;

  private get groupId(): string {
    return 'novio-' + this.normalizedConstructorName() + '-consumer-group';
  }

  private get topic(): string {
    return 'novio-' + this.normalizedConstructorName() + '-topic';
  }

  private normalizedConstructorName(): string {
    return _.kebabCase(this.constructor.name.replace('Queue', ''));
  }

  private async consumerMessageHandler({ topic, partition, message }: EachMessagePayload): Promise<void> {
    const payload = message.value?.toString();
    if (!payload) {
      return;
    }

    await this.process(JSON.parse(payload));
    const currentOffset = Number(message.offset);
    const nextOffset = currentOffset + 1;
    await this._consumer.commitOffsets([
      {
        topic,
        partition,
        offset: nextOffset.toString(),
      },
    ]);
  }

  private getErrorCode(error: LogEntry): string | undefined {
    for (const [key, errorMessage] of Object.entries(KafkaErrorCodeEnum)) {
      if (error.log?.error === errorMessage) {
        return key;
      }
    }
    return;
  }
}
