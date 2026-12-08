import { BaseCommand } from '@adonisjs/core/ace';
import VoucherDetailsService from '#services/voucher_details_service';

export default class RunDemoDetails extends BaseCommand {
  public static commandName = 'run:demo-details';
  public static description = 'Simulates an API request for voucher details and outputs raw JSON';
  public static options = { startApp: true };

  public async run() {
    const customerId = 1756293702473631;
    const voucherId = 'PVR_QC_1_500';

    this.logger.info(`Simulating GET /reward-api/v1/vouchers/details/${voucherId}`);
    this.logger.info(`Auth User: Customer ${customerId}`);
    
    try {
      const response = await VoucherDetailsService.getDetailsV2(voucherId, customerId);
      console.log('\n--- REAL API RESPONSE JSON ---');
      console.log(JSON.stringify(response, null, 2));
      console.log('------------------------------\n');
    } catch (e: any) {
      this.logger.error(`Failed: ${e.message}`);
    }
  }
}
