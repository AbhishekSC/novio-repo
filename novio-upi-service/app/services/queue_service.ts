import { CoreGroupConsumer } from '#consumers/core_group_consumer';
import { UpiWebhookHandler } from '#kafkaHandler/upi_webhook_handler';
import { UpiCustomerDetailsHandler } from '#kafkaHandler/upi_customer_details_handle';

import NovioLoggingProducer from '#producers/novio_logging_producer';
import UpiWebhookProducer from '#producers/upi_webhook_producer';
import NovioNotificationProducer from '#producers/novio_notification_producer';
import NovioUpiRewardProducer from '#producers/novio_upi_reward_producer';
import NovioUpiVpaOrStatusProducer from '#producers/novio_upi_vpa_or_status_producer';

class QueueService {
  private readonly producers = [
    NovioLoggingProducer,
    UpiWebhookProducer,
    NovioNotificationProducer,
    NovioUpiRewardProducer,
    NovioUpiVpaOrStatusProducer,
  ];

  private readonly consumers = new CoreGroupConsumer([new UpiCustomerDetailsHandler(), new UpiWebhookHandler()]);

  async startQueue(): Promise<void> {
    await Promise.all([this.consumers.connect(), ...this.producers.map((p) => p.connect())]);
  }

  async stopQueue(): Promise<void> {
    await Promise.all([this.consumers.disconnect(), ...this.producers.map((p) => p.disconnect())]);
  }
}

export default new QueueService();
