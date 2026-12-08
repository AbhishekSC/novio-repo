import path from 'path';
import Application from '@ioc:Adonis/Core/Application';
import fs from 'node:fs';
import Event from '@ioc:Adonis/Core/Event';
import Utils from 'App/Utils/Utils';
import { CoreGroupConsumer } from 'App/Kafka/Consumers/CoreGroupConsumer';
import { UpiTransactionRewardConsumerHandler } from 'App/Kafka/handlers/UpiTransactionRewardConsumerHandler';
import { UpiVpaOrStatusConsumerHandler } from 'App/Kafka/handlers/UpiVpaOrStatusConsumerHandler';
import { RewardUsageSyncBackConsumerHandler } from 'App/Kafka/handlers/RewardUsageSyncBackConsumerHandler';
import { DcbEarnAckConsumerHandler } from 'App/Kafka/handlers/DcbEarnAckConsumerHandler';
import { EarnAckConsumerHandler } from 'App/Kafka/handlers/EarnAckConsumerHandler';
import { PromoEarnAckConsumerHandler } from 'App/Kafka/handlers/PromoEarnAckConsumerHandler';

type KafkaConsumerInstance = {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

type QueueInstanceType = {
  connectConsumer: () => Promise<void>;
  disconnectProducer: () => Promise<void>;
  disconnectConsumer: () => Promise<void>;
};

class QueueService {
  private get queueFolderPath(): string {
    return path.join(Application.appRoot, 'app/Queues');
  }

  private readonly registeredKafkaConsumers: KafkaConsumerInstance[] = [
    new CoreGroupConsumer([
      new UpiTransactionRewardConsumerHandler(),
      new UpiVpaOrStatusConsumerHandler(),
      new RewardUsageSyncBackConsumerHandler(),
      new DcbEarnAckConsumerHandler(),
      new EarnAckConsumerHandler(),
      new PromoEarnAckConsumerHandler(),
    ]),
  ];

  private async getKafkaQueueList(): Promise<string[]> {
    const files = await fs.promises.readdir(this.queueFolderPath);
    const kafkaQueues = [];
    for (const file of files) {
      const text = await fs.promises.readFile(path.join(this.queueFolderPath, file), 'utf8');
      if (text.toLowerCase().includes('extends basekafkaqueue')) {
        kafkaQueues.push(file);
      }
    }
    return kafkaQueues;
  }

  private async getQueueList(): Promise<string[]> {
    const queues = await this.getKafkaQueueList();
    return queues.map((queue) => path.join(this.queueFolderPath, queue));
  }

  private logStartupError(context: string, error: unknown): void {
    Event.emit('log-object', {
      error: Utils.collectionToString(error as Record<string, unknown>),
      context,
      message: 'Queue bootstrap error',
    });
  }

  public async startQueue(): Promise<void> {
    const queueList = await this.getQueueList();
    const startQueuePromises = queueList.map(async (queue) => {
      try {
        const { default: QueueInstance } = await import(queue);
        await (QueueInstance as QueueInstanceType).connectConsumer();
      } catch (error) {
        this.logStartupError(`queue:start:${queue}`, error);
      }
    });

    const startKafkaConsumers = this.registeredKafkaConsumers.map(async (consumer) => {
      try {
        await consumer.connect();
      } catch (error) {
        this.logStartupError('kafka-consumer:start', error);
      }
    });

    await Promise.allSettled([...startQueuePromises, ...startKafkaConsumers]);
  }

  public async stopQueue(): Promise<void> {
    const queueList = await this.getQueueList();
    const stopQueuePromises = queueList.map(async (queue) => {
      try {
        const { default: QueueInstance } = await import(queue);
        await (QueueInstance as QueueInstanceType).disconnectProducer();
        await (QueueInstance as QueueInstanceType).disconnectConsumer();
      } catch (error) {
        this.logStartupError(`queue:stop:${queue}`, error);
      }
    });

    const stopKafkaConsumers = this.registeredKafkaConsumers.map(async (consumer) => {
      try {
        await consumer.disconnect();
      } catch (error) {
        this.logStartupError('kafka-consumer:stop', error);
      }
    });

    await Promise.allSettled([...stopQueuePromises, ...stopKafkaConsumers]);
  }
}

export default new QueueService();
