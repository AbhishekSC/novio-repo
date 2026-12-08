import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class SbmCustomerUserProperty extends BaseCommand {
  public static commandName = 'sbm:customer-user-property';

  public static description = '';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'Mobile' })
  public mobile: string;

  @flags.string({ description: 'Code' })
  public code: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 100;

    const [{ count: totalCount }] = await Customer.query()
      .pojo<CountType>()
      .count('*')
      .where((query) => {
        query.whereNotNull(Customer.columnName('utmCampaign')).orWhereNotNull(Customer.columnName('utmSource'));
      })
      .if(this.code, (ifQuery) => {
        ifQuery.andWhere(Customer.columnName('code'), this.code);
      })
      .if(this.mobile, (ifQuery) => {
        ifQuery
          .innerJoin(Mobile.table, Mobile.queryColumn('customerId'), Customer.queryColumn('id'))
          .andWhere(Mobile.queryColumn('mobile'), this.mobile);
      });

    const totalBatches = Math.ceil(totalCount / batchSize);

    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;

      const customers = await Customer.query()
        .where((query) => {
          query.whereNotNull(Customer.columnName('utmCampaign')).orWhereNotNull(Customer.columnName('utmSource'));
        })
        .if(this.code, (ifQuery) => {
          ifQuery.andWhere(Customer.columnName('code'), this.code);
        })
        .if(this.mobile, (ifQuery) => {
          ifQuery
            .innerJoin(Mobile.table, Mobile.queryColumn('customerId'), Customer.queryColumn('id'))
            .andWhere(Mobile.queryColumn('mobile'), this.mobile);
        })
        .offset(offset)
        .limit(batchSize)
        .orderBy(Customer.columnName('createdAt'), 'asc');

      for (let j = 0; j < customers.length; j++) {
        const customer = customers[j];
        try {
          await CleverTapQueue.send({
            customerId: customer.id,
            utmCampaign: customer.utmCampaign,
            utmSource: customer.utmSource,
            step: CleverTapEventEnum.SBM_CUSTOMER_UTM_PROPERTY,
          });

          await MixPanelQueue.send({
            utmCampaign: customer.utmCampaign,
            utmSource: customer.utmSource,
            customerId: customer.id,
            step: MixPanelEventsEnum.SBM_CUSTOMER_UTM_PROPERTY,
          });

          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + j + 1, totalCount)}`);
        } catch (error) {
          this.logger.error(`Error occureds ${customer.id}`);
        }
      }
    }
    this.logger.info('Process Stopped!');
    process.exit();
  }
}
