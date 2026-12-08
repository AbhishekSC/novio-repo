import { BaseCommand } from '@adonisjs/core/build/standalone';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';

export default class SbmCustomerEmail extends BaseCommand {
  public static commandName = 'sbm:customer-email';

  public static description = '';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 100;

    const [{ count: totalCount }] = await SbmCustomerDetail.query().pojo<CountType>().count('*');

    const totalBatches = Math.ceil(totalCount / batchSize);
    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;

      const sbmCustomerDetails = await SbmCustomerDetail.query()
        .offset(offset)
        .limit(batchSize)
        .orderBy(SbmCustomerDetail.columnName('createdAt'), 'asc');

      for (let j = 0; j < sbmCustomerDetails.length; j++) {
        const sbmCustomerDetail = sbmCustomerDetails[j];
        try {
          await CleverTapQueue.send({
            customerId: sbmCustomerDetail.customerId,
            step: CleverTapEventEnum.SBM_CUSTOMER_EMAIL,
            email: sbmCustomerDetail.email,
          });
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + j + 1, totalCount)}`);
        } catch (error) {
          this.logger.error(`Error occureds ${sbmCustomerDetail.customerId}`);
        }
      }
    }
    this.logger.info('Process Stopped!');
    process.exit();
  }
}
