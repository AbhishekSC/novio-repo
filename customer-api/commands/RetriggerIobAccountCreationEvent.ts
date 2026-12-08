import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import { IobStatusEnum } from 'Contracts/enums/Iob';

export default class RetriggerIobAccountCreationEvent extends BaseCommand {
  public static commandName = 'iob:retrigger-account-creation-event';

  public static description =
    'Retrigger CT_IOB_ACCOUNT_CREATION_SUCCESS, MP_IOB_ACCOUNT_CREATION_SUCCESS, APF_IOB_ACCOUNT_CREATION_SUCCESS events for given customer IDs';

  @flags.string({ description: 'Comma-separated customer IDs (e.g. "123,456,789")' })
  public ids: string;

  public static settings = {
    loadApp: true,
  };

  constructor(app: ApplicationContract, kernel: Kernel) {
    super(app, kernel);
  }

  public async run(): Promise<void> {
    let customerIds: number[] = [
      1783935248093624, 1784352845723719, 1782281170114352, 1784043388296735, 1783511625616784, 1712388693279352,
      1783925987759187, 1784224158567936, 1784115421881243, 1784177070849833, 1783484978527943, 1784459822518531,
      1784430444624657, 1780466576405160, 1783883165499600, 1783079902573430, 1784200885349809, 1782714938657456,
      1783744610562915, 1784273936334668, 1783370951126314, 1784255837511432, 1783966721517581, 1730348747535309,
      1783967371239709, 1783858435989835, 1783956509395514, 1784083095736561, 1783990369089416, 1783920041472991,
      1784107302173866, 1783910303024550, 1783857428390370, 1783139605874980, 1783760826934615, 1784376394487922,
      1784109214179927, 1784472312870725, 1784372675859323, 1783339547899478, 1784187970638766, 1784190851236670,
      1783028608531248, 1770205041012418, 1784024093573123, 1782799799503638, 1784230188095655, 1783951635158555,
      1784117704146775, 1783812712145602, 1784424954218838, 1784432350072635, 1783498745084802, 1784220169814394,
      1783762425094944, 1784004670048243,
    ];

    if (!customerIds) {
      customerIds = this.ids
        .split(',')
        .map((id) => parseInt(id.trim(), 10))
        .filter((id) => !isNaN(id));
    }

    if (!customerIds.length) {
      this.logger.error('No valid customer IDs found in the provided input');
      return;
    }

    this.logger.info(`Fetching ${customerIds.length} customer(s) from database...`);

    const customers = await IobCustomerDetail.query()
      .whereIn(IobCustomerDetail.queryColumn('customerId'), customerIds)
      .andWhere(IobCustomerDetail.queryColumn('status'), IobStatusEnum.CARD_ISSUED);

    this.logger.info(`Sending events for ${customers.length} customer(s)...`);

    let successCount = 0;
    let failCount = 0;

    for (const iobCustomerDetail of customers) {
      try {
        await IobHelper.sendApiEvent({
          clevertapEventName: CleverTapEventEnum.CT_IOB_ACCOUNT_CREATION_SUCCESS,
          mixpanelEventName: MixPanelEventsEnum.MP_IOB_ACCOUNT_CREATION_SUCCESS,
          appsFlyEventName: AppsFlyerEventEnum.APF_IOB_ACCOUNT_CREATION_SUCCESS,
          eventData: {
            customerId: iobCustomerDetail.customerId,
            cardName: iobCustomerDetail.cardName,
            fdAmount: iobCustomerDetail.meta?.fdAmount,
            creditLimit: iobCustomerDetail.creditLimit,
            timestamp: iobCustomerDetail.cardIssuedDate,
          },
        });

        this.logger.success(`Events sent for customerId: ${iobCustomerDetail.customerId}`);
        successCount++;
      } catch (error) {
        this.logger.error(`Failed for customerId: ${iobCustomerDetail.customerId} - ${error.message}`);
        failCount++;
      }
    }

    this.logger.info(`Done. Success: ${successCount}, Failed: ${failCount}`);
  }
}
