import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import MixPanelService from 'App/Libraries/MixPanel/index';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';

export default class MixPanelRegistrationReferrerProfileUpdate extends BaseCommand {
  public static commandName = 'mixpanel:update-registration-referrer-profile';

  public static description = 'Update registration_referrer_id in Mixpanel profile data';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'Filter by customer code' })
  public codes: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    if (!this.codes) {
      this.logger.info(`Filtering customers with codes: ${this.codes}`);
      process.exit(1);
    }

    const customers = await Customer.query().if(this.codes, (query) => {
      query.andWhereIn(Customer.columnName('code'), this.codes.split(',') as string[]);
    });
    if (!customers.length) {
      this.logger.info('No customers found for the provided filters.');
      return;
    }

    for (let index = 0; index < customers.length; index++) {
      const customer = customers[index];
      try {
        const registrationReferrerId = await this.getRegistrationReferrerId(customer);

        if (!registrationReferrerId) {
          this.logger.error(`Referrer not found for customer ${customer.id}`);
          continue;
        }

        await MixPanelService.uploadProfile({
          distinctId: customer.code,
          customerId: customer.id,
          step: MixPanelEventsEnum.PROFILE,
          profileData: {
            registration_referrer_id: registrationReferrerId,
          },
        });
      } catch (error) {
        this.logger.error(`Error updating Mixpanel profile for customer ${customer.id}: ${error}`);
      }

      this.logger.logUpdate(`PROFILE UPDATE PROGRESS: ${Utils.getProgressBar(index + 1, customers.length)}`);
    }
  }

  private async getRegistrationReferrerId(customer: Customer): Promise<string | null> {
    if (!customer.referrerCode) {
      return null;
    }

    const referrerCustomer = await Customer.query()
      .select([Customer.queryColumn('id'), Customer.queryColumn('code')])
      .where(Customer.queryColumn('referralCode'), customer.referrerCode)
      .first();

    return referrerCustomer?.code || null;
  }
}
