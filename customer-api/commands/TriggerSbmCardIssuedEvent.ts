import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';

export default class TriggerSbmCardIssuedEvent extends BaseCommand {
  public static commandName = 'trigger:card-issued-event';

  public static description = 'Trigger card issued ct and mp event';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  @flags.array({ description: 'List of customer ids' })
  public customerids: string[];

  public async run(): Promise<void> {
    this.logger.info('Process Started');
    const sbmCustomerDetails = await SbmCustomerDetail.query()
      .select('customerId')
      .where({ cardIssued: true })
      .andWhereNotNull('cardIssuedDate')
      .if(this.customerids && this.customerids.length, (ifQuery) => {
        ifQuery.whereIn('customerId', this.customerids);
      });

    for (const sbmCustomerDetail of sbmCustomerDetails) {
      await CleverTapQueue.send({
        customerId: sbmCustomerDetail.customerId,
        step: CleverTapEventEnum.CT_ACCOUNT_CREATION_SUCCESS,
      });

      await MixPanelQueue.send({
        customerId: sbmCustomerDetail.customerId,
        step: MixPanelEventsEnum.MP_ACCOUNT_CREATION_SUCCESS,
      });
    }
    this.logger.info('Process Stopped');
  }
}
