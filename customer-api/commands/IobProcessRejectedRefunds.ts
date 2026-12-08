import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerService from 'App/Services/IobCustomerService';
import { IobStatusEnum, IobSubStatusEnum } from 'Contracts/enums/Iob';

export default class IobProcessRejectedRefunds extends BaseCommand {
  public static commandName = 'iob:process-rejected-refunds';

  public static description =
    'Process IOB leads already rejected (VKYC/AML/negative-list) that never had a refund initiated, and trigger it';

  @flags.array({ description: 'Process specific Customer by ID', alias: 'id' })
  public customerid: number[];

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const customers = await IobCustomerDetail.query()
      .where('status', IobStatusEnum.APPLICATION_REJECTED)
      .whereIn('subStatus', [IobSubStatusEnum.VKYC_REJECT, IobSubStatusEnum.AML_REJECT, IobSubStatusEnum.NEGATIVE_LIST])
      .whereRaw(`(${IobCustomerDetail.queryColumn('meta')}->>'isRefundInitiated') IS DISTINCT FROM 'true'`)
      .if(this.customerid?.length, (query) => {
        query.whereIn('customerId', this.customerid);
      });

    this.logger.info(`Total customers to process: ${customers.length}`);

    for (const customer of customers) {
      try {
        await IobCustomerService.initiateRefund(customer);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Error initiating refund for customer ${customer.customerId}: ${message}`);
      }
    }

    this.logger.info('PROCESS COMPLETED!!!');
  }
}
