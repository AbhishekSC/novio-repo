import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import Utils from 'App/Utils/Utils';
import { SpenseEventNamesEnum } from 'Contracts/enums/SbmSpense';
import { DateTime } from 'luxon';

export default class TriggerSbmDpdNotificationEvent extends BaseCommand {
  public static commandName = 'trigger:dpd-notification-event';

  public static description = 'Trigger dpd notification ct and mp event';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'provide start date' })
  public from: string;

  @flags.string({ description: 'provide end date' })
  public to: string;

  @flags.array({ description: 'List of customer ids' })
  public customerIds: string[];

  public async run(): Promise<void> {
    this.logger.info('Process Started');

    let startDate = DateTime.fromFormat('2025-09-16', 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    if (this.from) {
      startDate = DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    let endDate = DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    if (this.to) {
      endDate = DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    const customerSpenseTimelines = await CustomerSpenseTimeline.query()
      .where({
        eventName: SpenseEventNamesEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION,
      })
      .if(this.customerIds && this.customerIds.length, (ifQuery) => {
        ifQuery.whereIn('customerId', this.customerIds);
      })
      .whereBetween('createdAt', [startDate, endDate]);

    for (const [index, customerSpenseTimeline] of customerSpenseTimelines.entries()) {
      const webhookData = Utils.mapKeyWithValue(customerSpenseTimeline.response);
      await CleverTapQueue.send({
        customerId: customerSpenseTimeline.customerId,
        step: CleverTapEventEnum.CT_SPENSE_WEBHOOK,
        eventName: CleverTapEventEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION,
        timestamp: customerSpenseTimeline.createdAt,
        webhookData,
      });

      await MixPanelQueue.send({
        customerId: customerSpenseTimeline.customerId,
        step: MixPanelEventsEnum.MP_SPENSE_WEBHOOK,
        eventName: MixPanelEventsEnum.BANKING_CREDIT_CARD_DPD_NOTIFICATION,
        timestamp: customerSpenseTimeline.createdAt,
        webhookData,
      });
      this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index + 1, customerSpenseTimelines.length)}`);
    }
    this.logger.info('Process Stopped');
  }
}
