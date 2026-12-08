import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import UpiTransaction from 'App/Models/UpiTransaction';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import {
  OliveUpiApiFeatureEnum,
  OliveUpiApiSubFeatureEnum,
  UpiStatusEnum,
  NovioCardUpiStatusEnum,
} from 'Contracts/enums/OliveUpi';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import Utils from 'App/Utils/Utils';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

export default class CustomerUpiStatusMigration extends BaseCommand {
  @flags.number({ description: 'Process a single customer by ID' })
  public customerId!: number;

  public static commandName = 'customer:upi-status-migration';

  public static description = 'Migrate upi_status and novio_card_status for existing customers and send to CT/MP';

  @flags.string({ description: 'provide a start date' })
  public from!: string;

  @flags.string({ description: 'provide a end date' })
  public to!: string;

  public static settings = { loadApp: true };

  public async run(): Promise<void> {
    this.logger.info('PROCESS RUNNING');
    try {
      const defaultCardIssuedCutoffDate = DateTime.now()
        .minus({ days: 30 })
        .toUTC()
        .endOf('day')
        .toFormat('yyyy-MM-dd HH:mm:ss');

      const dateRangeFilter = this.getDateRangeFilter(defaultCardIssuedCutoffDate);

      const customerIdRows = await this.buildBaseQuery(dateRangeFilter)
        .orderBy(Customer.queryColumn('id'))
        .select(Customer.queryColumn('id'));
      const customerIdList = Array.isArray(customerIdRows) ? customerIdRows : [];
      this.logger.info(`Total customers to process: ${customerIdList.length}`);

      const batchSize = 1000;
      const loopSize = Math.ceil(customerIdList.length / batchSize);
      let totalProcessed = 0;

      for (let batchIndex = 0; batchIndex < loopSize; batchIndex++) {
        const offset = batchIndex * batchSize;
        const batchCustomerIds = customerIdList.slice(offset, offset + batchSize);
        for (const row of batchCustomerIds) {
          try {
            const { id } = row as { id: number };
            const customer = await Customer.find(id);

            if (!customer) {
              continue;
            }

            const upiStatus = await this.resolveUpiStatus(customer.id);
            customer.upiStatus = upiStatus;
            await customer.save();

            const novioCardStatus = await this.resolveNovioCardStatus(customer.id);

            await CleverTapQueue.send({
              step: CleverTapEventEnum.CUSTOMER_UPI_STATUS,
              customerId: customer.id,
              oliveUpiEventData: { upi_status: upiStatus, novio_card_status: novioCardStatus },
            });
            await MixPanelQueue.send({
              step: MixPanelEventsEnum.CUSTOMER_UPI_STATUS,
              customerId: customer.id,
              oliveUpiEventData: { upi_status: upiStatus, novio_card_status: novioCardStatus },
            });
            totalProcessed++;
            this.logger.info(`Processed customerId ${customer.id}`);
          } catch (error) {
            const errorString = typeof error === 'string' ? error : String(error);
            this.logger.error(
              `Failed for customerId ${(row as { id: number }).id}: ${Utils.collectionToString(errorString)}`,
            );
            this.logger.error(errorString);
          }
        }
      }
      this.logger.info(`PROCESS STOPPED. Total processed: ${totalProcessed}`);
    } catch (error) {
      const errorString = typeof error === 'string' ? error : String(error);
      this.logger.error(`Error in customer:upi-status-migration: ${Utils.collectionToString(errorString)}`);
      this.logger.error(errorString);
      process.exit();
    }
  }

  private buildBaseQuery(dateRangeFilter: { from?: string; to: string }): ReturnType<typeof Customer.query> {
    return Customer.query()
      .leftJoin(
        YesBankCustomerDetail.table,
        `${YesBankCustomerDetail.queryColumn('customerId')}`,
        Customer.queryColumn('id'),
      )
      .leftJoin(SbmCustomerDetail.table, `${SbmCustomerDetail.queryColumn('customerId')}`, Customer.queryColumn('id'))
      .leftJoin(DcbCustomerDetail.table, `${DcbCustomerDetail.queryColumn('customerId')}`, Customer.queryColumn('id'))
      .leftJoin(
        CustomerSbmSummary.table,
        `${CustomerSbmSummary.queryColumn('customerId')}`,
        SbmCustomerDetail.queryColumn('customerId'),
      )
      .leftJoin(
        CustomerDcbSummary.table,
        `${CustomerDcbSummary.queryColumn('customerId')}`,
        DcbCustomerDetail.queryColumn('customerId'),
      )
      .if(dateRangeFilter.from, (ifQuery) => {
        ifQuery.whereRaw(
          `COALESCE(${YesBankCustomerDetail.queryColumn('cardIssuedDate')}, ${SbmCustomerDetail.queryColumn(
            'cardIssuedDate',
          )}, ${DcbCustomerDetail.queryColumn('cardIssuedDate')}) >= ?`,
          [dateRangeFilter.from as string],
        );
      })
      .whereRaw(
        `COALESCE(${YesBankCustomerDetail.queryColumn('cardIssuedDate')}, ${SbmCustomerDetail.queryColumn(
          'cardIssuedDate',
        )}, ${DcbCustomerDetail.queryColumn('cardIssuedDate')}) <= ?`,
        [dateRangeFilter.to],
      )
      .where((q) =>
        q.whereRaw(
          `(${CustomerSbmSummary.table}.card_closed = false OR ${CustomerSbmSummary.table}.card_closed IS NULL)`,
        ),
      )
      .where((q) =>
        q.whereRaw(
          `(${CustomerDcbSummary.table}.card_closed = false OR ${CustomerDcbSummary.table}.card_closed IS NULL)`,
        ),
      )
      .andWhereNull(Customer.queryColumn('upiStatus'))
      .if(this.customerId, (ifQuery) => ifQuery.where(Customer.queryColumn('id'), this.customerId));
  }

  private getDateRangeFilter(defaultCardIssuedCutoffDate: string): {
    from?: string;
    to: string;
  } {
    const parsedFromDate = this.from ? DateTime.fromISO(this.from, { zone: 'utc' }) : undefined;
    const parsedToDate = this.to ? DateTime.fromISO(this.to, { zone: 'utc' }) : undefined;

    if (parsedFromDate && !parsedFromDate.isValid) {
      throw new Error('Invalid --from date. Please provide a valid ISO date like 2026-07-01');
    }

    if (parsedToDate && !parsedToDate.isValid) {
      throw new Error('Invalid --to date. Please provide a valid ISO date like 2026-07-31');
    }

    const from = parsedFromDate?.startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    const to = parsedToDate?.endOf('day').toFormat('yyyy-MM-dd HH:mm:ss') ?? defaultCardIssuedCutoffDate;

    if (
      from &&
      to &&
      DateTime.fromFormat(from, 'yyyy-MM-dd HH:mm:ss').toMillis() >
        DateTime.fromFormat(to, 'yyyy-MM-dd HH:mm:ss').toMillis()
    ) {
      throw new Error('--from cannot be greater than --to');
    }

    return { from, to };
  }

  private async resolveUpiStatus(customerId: number): Promise<UpiStatusEnum> {
    const activatedTransaction = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .where(UpiTransaction.columnName('apiFeature'), OliveUpiApiFeatureEnum.DEBIT_PAYMENT)
      .where(UpiTransaction.columnName('apiSubFeature'), OliveUpiApiSubFeatureEnum.PAYMENTS)
      .first();
    if (activatedTransaction) {
      return UpiStatusEnum.ACTIVATED;
    }
    const registeredTransaction = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .whereIn(UpiTransaction.columnName('apiFeature'), [
        OliveUpiApiFeatureEnum.ACCOUNT_LINKED,
        OliveUpiApiFeatureEnum.VPA_UPDATED,
      ])
      .first();
    if (registeredTransaction) {
      return UpiStatusEnum.REGISTERED;
    }
    return UpiStatusEnum.ENABLED;
  }

  private async resolveNovioCardStatus(customerId: number): Promise<NovioCardUpiStatusEnum | undefined> {
    const hasTransacted = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .where('is_novio_card_txn', true)
      .first();
    if (hasTransacted) {
      return NovioCardUpiStatusEnum.TRANSACTED;
    }

    const hasLinked = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .where('is_novio_card_linked', true)
      .first();
    if (hasLinked) {
      return NovioCardUpiStatusEnum.ADDED;
    }
    return undefined;
  }
}
