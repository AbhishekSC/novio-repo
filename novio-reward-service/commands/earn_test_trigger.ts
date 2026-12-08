/**
 * Fires a real Kafka earn-trigger message for one of the 5 earn sources, so
 * you can test Coin Earn even though Postman can't send a Kafka message
 * directly — this is the "send the trigger" half; use Postman's
 * GET /reward/v1/customers/:customerId/balance to check the "before vs
 * after" result.
 *
 * Usage (flags are kebab-case):
 *   node ace earn:test-trigger --source=sbm --customer-id=123 --coins=50
 *   node ace earn:test-trigger --source=upi --customer-id=123 --coins=20
 *   node ace earn:test-trigger --source=dcb --customer-id=123 --coins=30
 *   node ace earn:test-trigger --source=iob --customer-id=123 --coins=15
 *   node ace earn:test-trigger --source=promo --customer-id=123 --coins=100
 */
import { BaseCommand, flags } from '@adonisjs/core/ace';

export default class EarnTestTrigger extends BaseCommand {
  public static commandName = 'earn:test-trigger';
  public static description = 'Publish a real Kafka earn-trigger message for one source, for manual testing';
  public static options = { startApp: true };

  @flags.string({ description: 'sbm | upi | dcb | iob | promo' })
  public declare source: string;

  @flags.number({ description: 'The customer to credit' })
  public declare customerId: number;

  @flags.number({ description: 'How many coins to credit' })
  public declare coins: number;

  public async run(): Promise<void> {
    if (!this.source || !this.customerId || !this.coins) {
      this.logger.error('Usage: node ace earn:test-trigger --source=<sbm|upi|dcb|iob|promo> --customerId=<id> --coins=<n>');
      return;
    }

    const { KafkaTopic } = await import('#contracts/enums/kafka_topic');
    const { BaseKafkaProducer } = await import('#producers/base_kafka_producer');
    const { RewardsSourceEnum, RewardsTransactionTypeEnum, RewardsTransactionPurposeEnum } = await import(
      '#contracts/enums/rewards'
    );

    class ScratchProducer extends BaseKafkaProducer {
      public async send(topic: string, payload: Record<string, unknown>): Promise<void> {
        await (this as any).publish(topic, payload);
      }
    }
    const producer = new ScratchProducer();

    const now = new Date().toISOString();
    const uniqueRef = `TEST-${this.source.toUpperCase()}-${Date.now()}`;

    switch (this.source) {
      case 'sbm':
        await producer.send(KafkaTopic.REWARDS.EARN_TRIGGER, {
          customerId: this.customerId,
          source: RewardsSourceEnum.SBM,
          earnedDate: now,
          sourceReference: uniqueRef,
          payload: { points_type: [{ value: this.coins }] },
          earnedRewardsQueueLogId: Date.now(),
        });
        this.logger.info(`Published SBM earn trigger: ${this.coins} coins (from points_type sum) to customer ${this.customerId}`);
        break;

      case 'upi':
        await producer.send(KafkaTopic.REWARDS.UPI_EARN_FORWARD, {
          customerId: this.customerId,
          novioCoins: this.coins,
          userType: 'EXISTING',
          upiTransactionId: uniqueRef,
          transactionPurpose: RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
          coinsLimit: 999999,
        });
        this.logger.info(`Published UPI earn forward: ${this.coins} coins to customer ${this.customerId}`);
        break;

      case 'dcb':
        await producer.send(KafkaTopic.REWARDS.DCB_EARN_TRIGGER, {
          customerId: this.customerId,
          earnedDate: now,
          coins: this.coins,
          dcbTransactionId: uniqueRef,
          dcbEntityId: `TEST-ENTITY-${this.customerId}`,
          rowId: Date.now(),
          meta: {},
        });
        this.logger.info(`Published DCB earn trigger: ${this.coins} coins to customer ${this.customerId}`);
        break;

      case 'iob':
        await producer.send(KafkaTopic.REWARDS.EARN_CREDIT, {
          customerId: this.customerId,
          source: RewardsSourceEnum.IOB,
          coins: this.coins,
          type: RewardsTransactionTypeEnum.CREDIT,
          purpose: RewardsTransactionPurposeEnum.REWARDS_EARNED,
          earnedDate: now,
          sourceReference: uniqueRef,
          earnedRewardsQueueLogId: Date.now(),
        });
        this.logger.info(`Published IOB earn credit: ${this.coins} coins to customer ${this.customerId}`);
        break;

      case 'promo':
        await producer.send(KafkaTopic.REWARDS.PROMO_EARN_CREDIT, {
          customerId: this.customerId,
          coins: this.coins,
          source: 'TEST_PROMO',
          startDate: now,
          endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          displayMessage: 'Test promo credit',
          sourceReference: uniqueRef,
        });
        this.logger.info(`Published Promo earn credit: ${this.coins} coins to customer ${this.customerId}`);
        break;

      default:
        this.logger.error(`Unknown source "${this.source}" — use sbm, upi, dcb, iob, or promo`);
        return;
    }

    this.logger.info('Message published. Wait ~2-3 seconds, then check balance in Postman.');
    process.exit(0);
  }
}
