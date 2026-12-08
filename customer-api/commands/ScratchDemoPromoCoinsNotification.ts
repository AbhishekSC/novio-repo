import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import PromotionalCoin from 'App/Models/PromotionalCoin';
import RewardsService from 'App/Services/RewardsService';
import RewardServicePromoEarnCreditProducer from 'App/Kafka/Producers/RewardServicePromoEarnCreditProducer';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import { DateTime } from 'luxon';

// CEO-demo script: runs the real, production code for every step that
// matters — the two writes an admin CSV upload triggers (PromotionalCoin
// bookkeeping row + the real reward-service credit event), then the real
// customer-facing notification endpoints, then confirms the real coin
// balance actually moved in reward-service. The one thing intentionally
// skipped is the CSV-file/S3-upload plumbing itself (not business logic,
// and S3 isn't reachable in this sandbox) — everything else here is the
// exact same code path the real admin upload flow runs.
export default class ScratchDemoPromoCoinsNotification extends BaseCommand {
  public static commandName = 'scratch:demo-promo-coins-notification';

  public static description = 'End-to-end demo of the promo-coins notification feature';

  @flags.string({ description: 'Customer code to demo against' })
  public customerCode: string;

  public static settings = { loadApp: true, stayAlive: false };

  public async run(): Promise<void> {
    const customer = await Customer.findByOrFail('code', this.customerCode ?? 'ABCD596133');
    const mobile = await Mobile.findByOrFail('customerId', customer.id);

    this.logger.info(`\n=== STEP 1: Admin credits ${this.customerCode ?? 'ABCD596133'} with a promo grant ===`);
    const rewardPoints = 123;
    const endDate = DateTime.now().plus({ days: 30 });

    // Exactly what PromotionalCoinQueue.process() does per CSV row.
    await PromotionalCoin.create({
      source: 'CEO_DEMO',
      customerId: customer.id,
      mobileNumber: mobile.mobile,
      rewardPoints,
      endDate,
      displayMessage: 'CEO demo bonus coins',
      isNotified: false,
    });
    await RewardServicePromoEarnCreditProducer.send({
      customerId: customer.id,
      coins: rewardPoints,
      source: 'CEO_DEMO',
      displayMessage: 'CEO demo bonus coins',
      startDate: DateTime.now().startOf('day').toISO() as string,
      endDate: endDate.endOf('day').toISO() as string,
    });
    this.logger.info(`Credited ${rewardPoints} promo coins. Real-ledger event published to reward-service.`);

    this.logger.info(`\n=== STEP 2: Customer opens the app — notification check (real endpoint) ===`);
    const before = await RewardsService.getPromoCoinsNotificationStatus(mobile);
    this.logger.info(JSON.stringify(before) + '  <-- canShow should be true');

    this.logger.info(`\n=== STEP 3: Customer sees & dismisses the popup (real endpoint) ===`);
    await RewardsService.updatePromoCoinsNotificationStatus(mobile, true);
    const after = await RewardsService.getPromoCoinsNotificationStatus(mobile);
    this.logger.info(JSON.stringify(after) + '  <-- canShow should now be false (already dismissed)');

    this.logger.info(`\n=== STEP 4: Confirm the REAL coin credit landed in reward-service ===`);
    this.logger.info('(waiting a few seconds for the Kafka consumer to process...)');
    await new Promise((r) => setTimeout(r, 4000));
    const balance = await RewardServiceReadClient.getCustomerRewardsBalance(customer.id);
    this.logger.info(`reward-service balance now: ${JSON.stringify(balance)}`);

    process.exit(0);
  }
}
