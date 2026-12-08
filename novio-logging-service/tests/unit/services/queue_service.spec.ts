import { test } from '@japa/runner';
import queueService from '#services/queue_service';
import DlqProducer from '#producers/dlq_producer';

test.group('QueueService', () => {
  test('startQueue() should connect all consumers and producers', async ({ assert }) => {
    let consumerConnected = false;
    let dlqProducerConnected = false;

    const consumersRef = (
      queueService as unknown as {
        consumers: { connect: () => Promise<void>; disconnect: () => Promise<void> };
      }
    ).consumers;

    const originalConsumerConnect = consumersRef.connect;
    const originalDlqConnect = DlqProducer.connect;

    consumersRef.connect = async (): Promise<void> => {
      consumerConnected = true;
    };

    DlqProducer.connect = async (): Promise<void> => {
      dlqProducerConnected = true;
    };

    await queueService.startQueue();

    assert.isTrue(consumerConnected);
    assert.isTrue(dlqProducerConnected);

    consumersRef.connect = originalConsumerConnect;
    DlqProducer.connect = originalDlqConnect;
  });

  test('stopQueue() should disconnect all consumers and producers', async ({ assert }) => {
    let consumerDisconnected = false;
    let dlqProducerDisconnected = false;

    const consumersRef = (
      queueService as unknown as {
        consumers: { connect: () => Promise<void>; disconnect: () => Promise<void> };
      }
    ).consumers;

    const originalConsumerDisconnect = consumersRef.disconnect;
    const originalDlqDisconnect = DlqProducer.disconnect;

    consumersRef.disconnect = async (): Promise<void> => {
      consumerDisconnected = true;
    };

    DlqProducer.disconnect = async (): Promise<void> => {
      dlqProducerDisconnected = true;
    };

    await queueService.stopQueue();

    assert.isTrue(consumerDisconnected);
    assert.isTrue(dlqProducerDisconnected);

    consumersRef.disconnect = originalConsumerDisconnect;
    DlqProducer.disconnect = originalDlqDisconnect;
  });
});
