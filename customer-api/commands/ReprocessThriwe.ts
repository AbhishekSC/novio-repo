import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import PaymentTransaction from 'App/Models/PaymentTransaction';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import { AirpayTransactionPaymentStatusEnum } from 'Contracts/enums/Airpay';
import ValuePackService from './../app/Services/ValuePackService';
import { DateTime } from 'luxon';
import Event from '@ioc:Adonis/Core/Event';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';

export default class ReprocessThriwes extends BaseCommand {
  public static commandName = 'thriwe:reprocess';

  public static description = 'Re-process thriwe api for success transactions';

  public static settings = {
    loadApp: true,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    try {
      const allSuccessTransactions = await PaymentTransaction.query()
        .where(PaymentTransaction.queryColumn('transactionStatus'), AirpayTransactionPaymentStatusEnum.SUCCESS)
        .andWhereRaw("meta->'transactionCallbackResponse'->>'TRANSACTIONPAYMENTSTATUS' IN (?, ?)", [
          AirpayTransactionPaymentStatusEnum.SUCCESS,
          AirpayTransactionPaymentStatusEnum.RISK,
        ])
        .preload('customerValuePack');

      for (const transaction of allSuccessTransactions) {
        try {
          const wasCustomerValuePackDeleted = await ValuePackService.getRemovedCustomerValuePack(
            transaction.valuePackId,
            transaction.customerId,
          );
          if (transaction.customerValuePack) {
            if (!transaction.customerValuePack.meta.dashboardUrl || !transaction.customerValuePack.expiryDate) {
              await ValuePackService.reprocessThriwe(transaction.customerValuePack, wasCustomerValuePackDeleted);
            }
          } else {
            await this.createCustomerValuePack(transaction);
          }
        } catch (error) {
          this.logger.error(`Error processing transactions: ${transaction.id} : `, error.toString());
          continue;
        }
      }
    } catch (error) {
      this.logger.error('Error processing transactions:', error.toString());
    }
    this.logger.info('PROCESS STOPPED!!!');
  }

  private async createCustomerValuePack(transaction: PaymentTransaction): Promise<void> {
    const customerValuePack = await CustomerValuePack.validateCreate({
      customerId: transaction.customerId,
      valuePackId: transaction.valuePackId,
      valuePack: transaction.meta.valuePack,
      transactionStatus: PaymentTransactionStatusEnum.PENDING,
      price: transaction.meta.valuePack?.buyForAmount,
      orderId: transaction.orderId,
      transactionId: transaction.id,
      meta: {
        termsAcceptanceDate: DateTime.local().toUTC().toSQL() as unknown as string,
      },
      isTermsAccepted: true,
      retryCount: 0,
    });

    Event.emit('thriwe:purchase_value_pack', {
      customerValuePackId: customerValuePack.id,
    });

    Event.emit('clevertap:value_pack_payment_status', {
      orderId: transaction.orderId,
      customerId: transaction.customerId,
    });
  }
}
