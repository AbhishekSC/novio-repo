import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import Customer from 'App/Models/Customer';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { UpiStatusEnum } from 'Contracts/enums/OliveUpi';
import Utils from 'App/Utils/Utils';

export default class CustomerUpiBlockUnblock extends BaseCommand {
  public static commandName = 'customer:upi-block-unblock';

  public static description = 'Block or unblock UPI for specific customers and fire CT/MP upi_status event';

  public static settings = { loadApp: true };

  @flags.array({ description: 'List of customer IDs to process' })
  public customerIds: number[];

  @flags.string({ description: 'Action: block or unblock' })
  public action: 'block' | 'unblock';

  public async run(): Promise<void> {
    this.logger.info('PROCESS RUNNING');
    try {
      if (!this.customerIds?.length) {
        this.logger.error('No customer IDs provided');
        return;
      }
      if (!['block', 'unblock'].includes(this.action)) {
        this.logger.error('Invalid action. Use block or unblock.');
        return;
      }
      for (const customerId of this.customerIds) {
        try {
          const customer = await Customer.find(customerId);
          if (!customer) {
            this.logger.error(`Customer not found: ${customerId}`);
            continue;
          }
          const meta = { ...(customer.meta ?? {}) };
          if (this.action === 'block') {
            if (meta.showUpi === 'false') {
              this.logger.info(`Customer ${customerId} is already blocked (showUpi=false). Skipping.`);
              continue;
            }
            meta.showUpi = 'false';
            meta.upiBlockedDate = DateTime.now().toISO();
            customer.upiStatus = UpiStatusEnum.BLOCKED;
            this.logger.info(`Blocking customerId ${customerId}`);
          } else {
            if (meta.showUpi === 'true') {
              this.logger.info(`Customer ${customerId} is already unblocked (showUpi=true). Skipping.`);
              continue;
            }
            meta.showUpi = 'true';
            meta.upiUnBlockerDate = DateTime.now().toISO();
            customer.upiStatus = await this.resolveUpiStatus(customerId);
            this.logger.info(`Unblocking customerId ${customerId}`);
          }
          customer.meta = meta;
          await customer.save();
          await CleverTapQueue.send({
            step: CleverTapEventEnum.CUSTOMER_UPI_STATUS,
            customerId: customerId,
            oliveUpiEventData: { upi_status: customer.upiStatus },
          });
          await MixPanelQueue.send({
            step: MixPanelEventsEnum.CUSTOMER_UPI_STATUS,
            customerId: customerId,
            oliveUpiEventData: { upi_status: customer.upiStatus },
          });
          this.logger.info(`Processed customerId ${customerId}`);
        } catch (error) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          this.logger.error(`Failed for customerId ${customerId}: ${Utils.collectionToString(error as any)}`);
        }
      }
      this.logger.info('PROCESS STOPPED');
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.logger.error(`Error in customer:upi-block-unblock: ${Utils.collectionToString(error as any)}`);
      process.exit();
    }
  }

  private async resolveUpiStatus(customerId: number): Promise<UpiStatusEnum> {
    const UpiTransaction = (await import('App/Models/UpiTransaction')).default;
    const { OliveUpiApiFeatureEnum, OliveUpiApiSubFeatureEnum } = await import('Contracts/enums/OliveUpi');
    const activatedTransaction = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .where(UpiTransaction.columnName('apiFeature'), OliveUpiApiFeatureEnum.DEBIT_PAYMENT)
      .where(UpiTransaction.columnName('apiSubFeature'), OliveUpiApiSubFeatureEnum.PAYMENTS)
      .first();
    if (activatedTransaction) {
      return UpiStatusEnum.ACTIVATED;
    }
    const registeredTransaction = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .whereIn(UpiTransaction.columnName('apiFeature'), [
        OliveUpiApiFeatureEnum.ACCOUNT_LINKED,
        OliveUpiApiFeatureEnum.VPA_UPDATED,
      ])
      .first();
    if (registeredTransaction) {
      return UpiStatusEnum.REGISTERED;
    }
    return UpiStatusEnum.ENABLED;
  }
}
