import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { CountType } from 'Contracts/types/Core';
import CredilioApiService from 'App/Libraries/CredilioApi';
import Utils from 'App/Utils/Utils';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';

export default class SbmCustomerLeadSource extends BaseCommand {
  public static commandName = 'sbm:customer-lead-source';

  public static description = '';

  @flags.string({ description: 'Credilio lead ids' })
  public credilioleadids: string;

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 100;

    const isCredilioLeadId = this.credilioleadids?.length > 0 ? true : false;

    const [{ count: totalCount }] = await SbmCustomerDetail.query()
      .pojo<CountType>()
      .count('*')
      .if(isCredilioLeadId, (IfQuery) => {
        IfQuery.whereIn(SbmCustomerDetail.columnName('credilioLeadId'), this.credilioleadids.split(','));
      })
      .if(!isCredilioLeadId, (IfQuery) => {
        IfQuery.whereNull(SbmCustomerDetail.columnName('source'));
      });

    const totalBatches = Math.ceil(totalCount / batchSize);
    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;

      const sbmCustomerDetails = await SbmCustomerDetail.query()
        .if(isCredilioLeadId, (IfQuery) => {
          IfQuery.whereIn(SbmCustomerDetail.columnName('credilioLeadId'), this.credilioleadids.split(','));
        })
        .if(!isCredilioLeadId, (IfQuery) => {
          IfQuery.whereNull(SbmCustomerDetail.columnName('source'));
        })
        .offset(offset)
        .limit(batchSize)
        .orderBy(SbmCustomerDetail.columnName('createdAt'), 'asc');
      for (let j = 0; j < sbmCustomerDetails.length; j++) {
        const customerDetail = sbmCustomerDetails[j];
        try {
          const { data, success } = await CredilioApiService.getSbmCustomerLeadSourceType({
            customerLeadId: customerDetail.credilioLeadId,
            customerId: customerDetail.customerId,
          });

          if (success && data) {
            const { source, organizationName, channelName } = data;

            await Promise.all([
              SbmCustomerDetail.validateUpdate(customerDetail.id, { source: source }),
              CleverTapQueue.send({
                customerId: customerDetail.customerId,
                sourceType: source,
                organizationName,
                channelName,
                step: CleverTapEventEnum.SBM_LEAD_SOURCE,
              }),
              MixPanelQueue.send({
                customerId: customerDetail.customerId,
                sourceType: source,
                organizationName,
                channelName,
                step: MixPanelEventsEnum.SBM_LEAD_SOURCE,
              }),
            ]);
          }
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + j + 1, totalCount)}`);
        } catch (error) {
          this.logger.error(`Error occureds ${customerDetail.customerId}`);
        }
      }
    }
    this.logger.info('Process Stopped!');
    process.exit();
  }
}
