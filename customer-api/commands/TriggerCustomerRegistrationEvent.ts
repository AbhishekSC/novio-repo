import { BaseCommand } from '@adonisjs/core/build/standalone';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import CleverTapQueueLog from 'App/Models/CleverTapQueueLog';
import Customer from 'App/Models/Customer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import AppsFlyerQueue from 'App/Queues/AppsFlyerQueue';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import SingularQueue from 'App/Queues/SingularQueue';
import Utils from 'App/Utils/Utils';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

export default class TriggerCustomerRegistrationEvent extends BaseCommand {
  public static commandName = 'customer:registration-event';

  public static description = 'Trigger customer registration event';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    const customers = await Customer.query()
      .select([Customer.queryColumn('id'), Customer.queryColumn('createdAt')])
      .leftJoin(SbmCustomerDetail.table, Customer.queryColumn('id'), SbmCustomerDetail.queryColumn('customerId'))
      .where(SbmCustomerDetail.queryColumn('journeyType'), SpenseJourneyTypeEnum.WEB);

    for (const [index, customer] of customers.entries()) {
      const registrationEvent = await CleverTapQueueLog.query()
        .where({ step: CleverTapEventEnum.CT_CUSTOMER_REGISTRATION_COMPLETE })
        .whereRaw(`params ->> 'customerId' = '${customer.id}'`);

      if (!registrationEvent.length) {
        await CleverTapQueue.send({
          customerId: customer.id,
          journeyType: SpenseJourneyTypeEnum.WEB,
          step: CleverTapEventEnum.CT_CUSTOMER_REGISTRATION_COMPLETE,
          timestamp: customer.createdAt,
        });
        await MixPanelQueue.send({
          customerId: customer.id,
          journeyType: SpenseJourneyTypeEnum.WEB,
          step: MixPanelEventsEnum.MP_CUSTOMER_REGISTRATION_COMPLETE,
          timestamp: customer.createdAt,
        });
        await SingularQueue.send({
          step: SingularEventEnum.SNG_CUSTOMER_REGISTRATION_COMPLETE,
          customerId: customer.id,
          journeyType: SpenseJourneyTypeEnum.WEB,
        });

        await AppsFlyerQueue.send({
          step: AppsFlyerEventEnum.APF_CUSTOMER_REGISTRATION_COMPLETE,
          customerId: customer.id,
          journeyType: SpenseJourneyTypeEnum.WEB,
        });
      }

      this.logger.logUpdate(`IN PROGRESS: ${Utils.getProgressBar(index + 1, customers.length)}`);
    }

    this.logger.info('PROCESS STOPPED');
  }
}
