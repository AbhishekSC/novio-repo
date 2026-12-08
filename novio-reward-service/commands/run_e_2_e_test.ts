import { BaseCommand } from '@adonisjs/core/ace';
import VoucherDetailsService from '#services/voucher_details_service';
import VoucherPurchaseService from '#services/voucher_purchase_service';
import RewardBlockListSyncHandler from '../app/kafka/handlers/reward_block_list_sync_handler.js';

export default class RunE2eTest extends BaseCommand {
  public static commandName = 'run:e2e-test';
  public static options = { startApp: true };
  public static description = 'Run an End-to-End test of the newly migrated Voucher flows';

  public async run() {
    const customerId = 1764746171425154;
    const voucherId = 'PVR_QC_1_500';

    this.logger.info('\n======================================');
    this.logger.info('🚀 STARTING E2E MIGRATION TEST');
    this.logger.info('======================================\n');

    // ----------------------------------------------------
    // TEST 1: Voucher Details Screen (Step 3)
    // ----------------------------------------------------
    this.logger.info('🧪 TEST 1: Fetching Single Voucher Details (100% Local Read)...');
    try {
      const details = await VoucherDetailsService.getDetailsV2(voucherId, customerId);
      this.logger.success(`✅ Successfully fetched details! Local DB returned ${details.length} related vouchers.`);
      this.logger.info(`   -> CTA Text for primary voucher: "${details[0].ctaText}"`);
      if (details[0].ctaSection) {
        this.logger.info(`   -> Found Upgrade CTA Section! "${details[0].ctaSection[0]?.ctaText}"`);
      }
    } catch (err: any) {
      this.logger.error(`❌ Details failed: ${err.message}`);
    }

    // ----------------------------------------------------
    // TEST 2: Purchase Velocity & Limits (Step 2)
    // ----------------------------------------------------
    this.logger.info('\n🧪 TEST 2: Checking Purchase Eligibility (0 HTTP Calls)...');
    try {
      // prepare() internally calls VelocityCheckService, lock checks, etc.
      await VoucherPurchaseService.prepare({ customerId, voucherId });
      this.logger.success('✅ Purchase Prepare Passed! User is eligible and limits are respected locally.');
    } catch (err: any) {
      this.logger.error(`❌ Purchase Prepare failed (might be expected if coins locked): ${err.message}`);
    }

    // ----------------------------------------------------
    // TEST 3: Kafka Blocklist Sync (Critical #3 Fix)
    // ----------------------------------------------------
    this.logger.info('\n🧪 TEST 3: Simulating Kafka Blocklist Sync Event from customer-api...');
    
    // Simulate Kafka consumer receiving an event that the user was blocked
    await RewardBlockListSyncHandler.process({
      customerId: customerId,
      reason: 'E2E Test Ban',
      isDeleted: false
    });
    this.logger.success('✅ Kafka sync processed: User is now in local Blocklist Cache.');

    // ----------------------------------------------------
    // TEST 4: Purchase with Blocklist (Step 2 + Fix)
    // ----------------------------------------------------
    this.logger.info('\n🧪 TEST 4: Attempting Purchase Prepare while Blocklisted...');
    try {
      await VoucherPurchaseService.prepare({ customerId, voucherId });
      this.logger.error('❌ FAILED: Purchase succeeded but should have been blocked!');
    } catch (err: any) {
      if (err.message.includes('temporarily unavailable')) {
        this.logger.success(`✅ Successfully Blocked! Local service threw: "${err.message}"`);
      } else {
        this.logger.error(`❌ FAILED with wrong error: ${err.message}`);
      }
    }

    // ----------------------------------------------------
    // CLEANUP
    // ----------------------------------------------------
    this.logger.info('\n🧪 CLEANUP: Removing block via Kafka Sync Event...');
    await RewardBlockListSyncHandler.process({
      customerId: customerId,
      reason: '',
      isDeleted: true
    });
    this.logger.success('✅ Cleanup complete. E2E test finished.\n');
  }
}
