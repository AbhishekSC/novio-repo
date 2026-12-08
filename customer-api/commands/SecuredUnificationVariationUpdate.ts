import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CleverTapService from 'App/Libraries/CleverTap/index';
import MixPanelService from 'App/Libraries/MixPanel/index';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CountType } from 'Contracts/types/Core';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';
import { DateTime } from 'luxon';
import { ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';

type QueryOptions = {
  code?: string;
  startDate: string;
  endDate: string;
  offset?: number;
  limit?: number;
};

export default class SecuredUnificationVariationUpdate extends BaseCommand {
  public static commandName = 'update:secured-unification-variation';

  public static description = 'Update unificationVariation in CleverTap and MixPanel profiles';

  public static settings = {
    loadApp: true,
  };

  @flags.number({ description: 'Manually change the batch size' })
  public batchSize: number;

  @flags.string({ description: 'Filter by customer code' })
  public code: string;

  @flags.string({ description: 'Filter customers created from date (yyyy-MM-dd)' })
  public from: string;

  @flags.string({ description: 'Filter customers created to date (yyyy-MM-dd)' })
  public to: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    try {
      const startDate = this.from
        ? DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss')
        : DateTime.fromISO('2026-01-19').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      const endDate = this.to
        ? DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss')
        : DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

      const queryOptions: QueryOptions = { code: this.code, startDate, endDate };
      const customerCount = await this.getCustomerCount(queryOptions);
      const batchSize = this.batchSize ?? 1000;
      const loopSize = Math.ceil(customerCount / batchSize);

      this.logger.info(`Total customers to process: ${customerCount}`);

      for (let i = 0; i < loopSize; i++) {
        const customerData = await this.getCustomers({
          ...queryOptions,
          offset: i * batchSize,
          limit: batchSize,
        });

        if (!customerData.length) {
          this.logger.error('Cannot find customer.');
          process.exit();
        }

        for (const [entry, customer] of customerData.entries()) {
          try {
            await CleverTapService.uploadProfile(
              {
                payload: {
                  identity: customer.code,
                  profileData: {
                    unification_variation: customer.securedCardVariation,
                    dcb_eligible: customer.showDcb,
                  },
                },
                eventName: CleverTapEventEnum.UNIFICATION_VARIATION,
              },
              customer.id,
            );

            await MixPanelService.uploadProfile({
              distinctId: customer.code,
              customerId: customer.id,
              step: MixPanelEventsEnum.UNIFICATION_VARIATION,
              profileData: {
                unification_variation: customer.securedCardVariation,
                dcb_eligible: customer.showDcb,
              },
            });

            this.logger.logUpdate(`Profile Updated ${Utils.getProgressBar(i * batchSize + entry + 1, customerCount)}`);
          } catch (error) {
            this.logger.error(`Error updating profile for customer ${customer.id}: ${error}`);
          }
        }
      }

      this.logger.info('PROCESS STOPPED!!!');
    } catch (error) {
      this.logger.info('Error in fetching customer. Error:', error);
      process.exit();
    }
  }

  private buildQuery(options: QueryOptions): ModelQueryBuilderContract<typeof Customer, Customer> {
    return Customer.query()
      .whereNotNull(Customer.columnName('securedCardVariation'))
      .if(options.code, (query) => {
        query.andWhere(Customer.columnName('code'), options.code as string);
      })
      .if(options.startDate, (query) => {
        query.andWhere(Customer.columnName('createdAt'), '>=', options.startDate);
      })
      .if(options.endDate, (query) => {
        query.andWhere(Customer.columnName('createdAt'), '<=', options.endDate);
      });
  }

  private async getCustomerCount(options: QueryOptions): Promise<number> {
    const [{ count }] = await this.buildQuery(options).pojo<CountType>().count('*');
    return count;
  }

  private async getCustomers(options: QueryOptions): Promise<Customer[]> {
    return this.buildQuery(options)
      .orderBy(Customer.queryColumn('createdAt'), 'asc')
      .offset(options.offset ?? 0)
      .limit(options.limit ?? 1000);
  }
}
