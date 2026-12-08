import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import Customer from 'App/Models/Customer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import Utils from 'App/Utils/Utils';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

type GetDataType = {
  customerId: number;
  mobile: number;
  name: string;
  journeyType: SpenseJourneyTypeEnum;
};

export default class SbmMigrateCtUserProperty extends BaseCommand {
  public static commandName = 'sbm:migrate-ct-user-property';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'Mobile' })
  public mobile: string;

  @flags.string({ description: 'From Date' })
  public from: string;

  @flags.string({ description: 'To Date' })
  public to: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 1000;

    let startDate = DateTime.now().minus({ month: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let endDate = DateTime.now().minus({ day: 1 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');

    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const [{ count }] = (await this.getData(startDate, endDate, { countOnly: true })) as CountType[];

    if (!count) {
      this.logger.info('No Records Found!');
      process.exit();
    }
    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const data = (await this.getData(startDate, endDate, { offset, batchSize })) as GetDataType[];

      for (const [index, log] of data.entries()) {
        try {
          await CleverTapQueue.send({
            step: CleverTapEventEnum.MIGRATE_SBM_USER_PROPERTY,
            customerId: log.customerId,
            mobile: log.mobile,
            journeyType: log.journeyType,
            name: log.name,
          });
        } catch (error) {
          this.logger.logError(`Error occurred: [${log.customerId}]`);
        }
        this.logger.logUpdate(`RETRY PROGRESS: ${Utils.getProgressBar(i * batchSize + index + 1, count)}`);
      }
    }
    this.logger.log('PROCESS STOPPED!!!');
    process.exit();
  }

  public async getData(
    fromDate: string,
    toDate: string,
    options?: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CountType[] | GetDataType[]> {
    const baseQuery = SbmCustomerDetail.query().leftJoin(
      Customer.table,
      Customer.queryColumn('id'),
      SbmCustomerDetail.queryColumn('customerId'),
    );

    if (this.mobile) {
      baseQuery.where(SbmCustomerDetail.queryColumn('mobile'), this.mobile);
    } else {
      baseQuery.andWhereBetween(SbmCustomerDetail.queryColumn('createdAt'), [fromDate, toDate]);
    }

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }
    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<GetDataType>()
          .select([
            `${Customer.queryColumn('id')} as customerId`,
            `${SbmCustomerDetail.queryColumn('mobile')} as mobile`,
            `${Customer.queryColumn('fullName')} as name`,
            `${SbmCustomerDetail.queryColumn('journeyType')} as journeyType`,
          ])
          .orderBy(SbmCustomerDetail.queryColumn('createdAt'), 'desc');
  }
}
