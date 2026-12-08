import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import { CountType } from 'Contracts/types/Core';
import { ModelQueryBuilderContract } from '@ioc:Adonis/Lucid/Orm';
import OliveUpiService from 'App/Services/OliveUpiService';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';

export default class CustomerUpiEnable extends BaseCommand {
  public static commandName = 'customer:upi-enable';

  public static description =
    'Enable showUpi for customers whose card was issued 30 days ago and fire CT/MP upi_status event';

  public static settings = { loadApp: true };

  @flags.boolean({
    description: 'Process all customers with card issued on or before 30 days ago, instead of only the specific date',
  })
  public backfill: boolean;

  @flags.number({ description: 'Process a single customer by ID' })
  public customerId: number;

  @flags.string({ description: 'provide a start date' })
  public from: string;

  @flags.string({ description: 'provide a end date' })
  public to: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS RUNNING');
    try {
      let startDate = DateTime.now().minus({ days: 34 }).toUTC().startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      let endDate = DateTime.now().minus({ days: 31 }).toUTC().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

      // --from 2026-04-01 --to 2026-04-27
      if (this.from) {
        startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').toUTC().startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      if (this.to) {
        endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').toUTC().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
      }

      const batchSize = 1000;
      const [{ count }] = await this.buildIobBaseQuery(startDate, endDate).pojo<CountType>().count('* as count');
      const totalCount = Number(count);

      if (!totalCount) {
        this.logger.info('No customers found with card issued 30 days ago');
        return;
      }

      this.logger.info(`Total customers to process: ${totalCount}`);

      const loopSize = Math.ceil(totalCount / batchSize);
      let totalProcessed = 0;

      for (let batchIndex = 0; batchIndex < loopSize; batchIndex++) {
        const offset = batchIndex * batchSize;

        const customerIds = (
          await this.buildIobBaseQuery(startDate, endDate)
            .orderBy(Customer.queryColumn('id'))
            .limit(batchSize)
            .offset(offset)
            .select(Customer.queryColumn('id'))
        ).map((c) => c.id);

        for (const customerId of customerIds) {
          try {
            const customer = await Customer.find(customerId);
            if (!customer) {
              throw new Error('Customer not found');
            }

            await OliveUpiService.enableCustomerUpi(customer);
          } catch (error) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this.logger.error(`Failed for customerId ${customerId}: ${Utils.collectionToString(error as any)}`);
          }
          totalProcessed++;
          this.logger.logUpdate(`Processed ${Utils.getProgressBar(totalProcessed, totalCount)}`);
        }
      }

      this.logger.info('PROCESS STOPPED');
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.logger.error(`Error in customer:upi-enable: ${Utils.collectionToString(error as any)}`);
      process.exit();
    }
  }

  public buildBaseQuery(startDate: string, endDate: string): ModelQueryBuilderContract<typeof Customer, Customer> {
    return Customer.query()
      .leftJoin(
        YesBankCustomerDetail.table,
        `${YesBankCustomerDetail.queryColumn('customerId')}`,
        Customer.queryColumn('id'),
      )
      .leftJoin(SbmCustomerDetail.table, `${SbmCustomerDetail.queryColumn('customerId')}`, Customer.queryColumn('id'))
      .leftJoin(
        CustomerSbmSummary.table,
        `${CustomerSbmSummary.queryColumn('customerId')}`,
        `${SbmCustomerDetail.queryColumn('customerId')}`,
      )
      .leftJoin(DcbCustomerDetail.table, `${DcbCustomerDetail.queryColumn('customerId')}`, Customer.queryColumn('id'))
      .leftJoin(
        CustomerDcbSummary.table,
        `${CustomerDcbSummary.queryColumn('customerId')}`,
        `${DcbCustomerDetail.queryColumn('customerId')}`,
      )
      .if(this.customerId, (ifQuery) => ifQuery.where(Customer.queryColumn('id'), this.customerId))
      .where((q) =>
        q
          .where(CustomerSbmSummary.queryColumn('cardClosed'), false)
          .orWhereNull(CustomerSbmSummary.queryColumn('cardClosed')),
      )
      .where((q) =>
        q
          .where(CustomerDcbSummary.queryColumn('cardClosed'), false)
          .orWhereNull(CustomerDcbSummary.queryColumn('cardClosed')),
      )
      .whereRaw(
        `(${Customer.queryColumn('meta')} IS NULL OR (${Customer.queryColumn(
          'meta',
        )}->>'showUpi') IS DISTINCT FROM 'true')`,
      )
      .andWhere((whereQuery) =>
        whereQuery
          .whereBetween(YesBankCustomerDetail.queryColumn('cardIssuedDate'), [startDate, endDate])
          .orWhereBetween(SbmCustomerDetail.queryColumn('cardIssuedDate'), [startDate, endDate])
          .orWhereBetween(DcbCustomerDetail.queryColumn('cardIssuedDate'), [startDate, endDate]),
      );
  }

  private buildIobBaseQuery(startDate: string, endDate: string): ModelQueryBuilderContract<typeof Customer, Customer> {
    return Customer.query()
      .leftJoin(
        IobCustomerDetailsNovio.table,
        `${IobCustomerDetailsNovio.queryColumn('customerId')}`,
        Customer.queryColumn('id'),
      )
      .andWhere((whereQuery) =>
        whereQuery.whereBetween(IobCustomerDetailsNovio.queryColumn('cardIssuedDate'), [startDate, endDate]),
      )
      .andWhere((whereQuery) => {
        whereQuery
          .where(IobCustomerDetailsNovio.queryColumn('cardClosed'), false)
          .orWhereNull(IobCustomerDetailsNovio.queryColumn('cardClosed'));
      })
      .whereRaw(
        `(${Customer.queryColumn('meta')} IS NULL OR (${Customer.queryColumn(
          'meta',
        )}->>'showUpi') IS DISTINCT FROM 'true')`,
      )
      .if(this.customerId, (ifQuery) => ifQuery.where(Customer.queryColumn('id'), this.customerId));
  }
}
