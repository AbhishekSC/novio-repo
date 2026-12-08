import { BaseCommand, Kernel, args, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import ReferEarnService from 'App/Services/ReferEarnService';
import { NovioLenderEnum } from 'Contracts/enums/Customer';

export default class ReferralRewardTransactionCreate extends BaseCommand {
  public static commandName = 'referral:reward-transaction-create';

  public static description = 'Create referral reward transaction entry for a customer by mobile number';

  @args.string({
    description: 'Mobile number of the customer (referee)',
    required: true,
  })
  public mobileNumber: string;

  @flags.string({
    description: 'Lender ID (SBM, DCB, YES, IOB)',
  })
  public lender: NovioLenderEnum;

  @flags.number({
    description: 'Lender lead ID',
  })
  public lenderLeadId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    if (!this.lender || !Object.values(NovioLenderEnum).includes(this.lender)) {
      this.logger.error(`Invalid or missing --lender. Must be one of: ${Object.values(NovioLenderEnum).join(', ')}`);
      return;
    }

    if (!this.lenderLeadId) {
      this.logger.error('Missing --lender-lead-id');
      return;
    }

    try {
      const mobile = await Mobile.findOneBy({ mobile: Number(this.mobileNumber) });
      if (!mobile) {
        this.logger.error(`No mobile record found for: ${this.mobileNumber}`);
        return;
      }

      const customer = await Customer.findOneBy({ id: mobile.customerId });
      if (!customer) {
        this.logger.error(`No customer found for mobile: ${this.mobileNumber}`);
        return;
      }

      if (!customer.referrerCode) {
        this.logger.error(`Customer ${customer.id} does not have a referrer code`);
        return;
      }

      this.logger.info(
        `Processing referral reward transaction for customer: ${customer.id}, lender: ${this.lender}, lenderLeadId: ${this.lenderLeadId}`,
      );

      await ReferEarnService.handleJourneyStarted(customer.id, this.lender, this.lenderLeadId);

      this.logger.success('Referral reward transaction created successfully');
    } catch (error) {
      this.logger.error(`Failed to create referral reward transaction: ${error.message}`);
      throw error;
    }

    this.logger.info('PROCESS STOPPED!!!');
  }
}
