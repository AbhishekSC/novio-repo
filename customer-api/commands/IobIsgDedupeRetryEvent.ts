import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import IobHelper from 'App/Libraries/Lenders/IOB/IobHelper';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CustomerTypeEnum, IobApiStepEnum, IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import Utils from 'App/Utils/Utils';

const ISG_DEDUPE_ERROR_CODE_MESSAGE_MAP: Record<string, string> = {
  TERR00001: 'Technical error or invalid request',
  GMCCTE00001: 'Invalid or expired token',
  GMCCNF00001: 'No data found',
};

export default class IobIsgDedupeRetryEvent extends BaseCommand {
  public static commandName = 'iob:isg-dedupe-retry-event';

  public static description = 'Trigger IOB_ISG_DEDUPE_API event for customers rejected with ETCC_CUSTOMER sub-status';

  @flags.number({ description: 'Run for a specific customer ID only' })
  public customerId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const query = IobCustomerDetail.query()
      .pojo<{ id: number; customerId: number }>()
      .select({ id: 'id', customerId: 'customer_id' })
      .where({ status: IobStatusEnum.APPLICATION_REJECTED, subStatus: IobSubStatusEnum.ETCC_CUSTOMER });

    if (this.customerId) {
      query.andWhere('customer_id', this.customerId);
    }

    const customers = await query;

    for (const [entry, customer] of customers.entries()) {
      await Utils.delay(50);

      const dedupeLog = await IobRequestResponseLog.query()
        .where({ iobCustomerDetailId: customer.id, step: IobApiStepEnum.ISG_DEDUPE })
        .orderBy('createdAt', 'desc')
        .first();

      const response = dedupeLog?.response as
        | { result?: string; errCode?: string; msg?: Array<{ respDesc?: string }> }
        | undefined;

      const failedReason =
        response?.msg?.[0]?.respDesc ||
        (response?.errCode ? ISG_DEDUPE_ERROR_CODE_MESSAGE_MAP[response.errCode] || response.errCode : '') ||
        'Unknown reason';

      const retryCount = await IobHelper.getRetryCount(customer.id, IobApiStepEnum.ISG_DEDUPE);

      const eventData = {
        customerId: customer.customerId,
        apiStatus: 'success',
        screenName: CustomerScreenEnum.IOB_REJECTION_SCREEN,
        failedReason: failedReason,
        retryCount,
        customerType: CustomerTypeEnum.ETB,
        timestamp: dedupeLog?.createdAt,
      };

      await IobHelper.sendApiEvent({
        clevertapEventName: CleverTapEventEnum.IOB_ISG_DEDUPE_API,
        mixpanelEventName: MixPanelEventsEnum.IOB_ISG_DEDUPE_API,
        eventData,
      });

      this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(entry + 1, customers.length)}`);
    }

    this.logger.info('PROCESS STOPPED!!!');
  }
}
