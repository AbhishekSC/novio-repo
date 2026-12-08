import Event from '@ioc:Adonis/Core/Event';

import { ThriweErrorEnum } from 'App/Libraries/Thriwe/contract/enum';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import ValuePackService from 'App/Services/ValuePackService';
import Utils from 'App/Utils/Utils';
import { TimelineStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import _ from 'lodash';
import { DateTime } from 'luxon';
import { ThriwePurchaseValuePackEventOptionsType } from 'start/events/thriwe';
import { BaseKafkaQueue } from './BaseKafkaQueue';

type PayloadType = { customerValuePackId: number };

class ThriweQueue extends BaseKafkaQueue<PayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeErrorRemark({ customerValuePackId }: PayloadType, error: any): Promise<void> {
    const remark = _.isString(error) ? error : error?.message;
    await CustomerValuePack.updateOneBy(
      { id: customerValuePackId },
      {
        remark,
      },
    );
  }

  public async send(options: ThriwePurchaseValuePackEventOptionsType): Promise<void> {
    try {
      await this.add({ customerValuePackId: options.customerValuePackId });
    } catch (error) {
      await this.storeErrorRemark({ customerValuePackId: options.customerValuePackId }, error);
    }
  }

  public async retry(options: ThriwePurchaseValuePackEventOptionsType): Promise<void> {
    try {
      const customerValuePack = await CustomerValuePack.find(options.customerValuePackId);
      if (customerValuePack) {
        await CustomerValuePack.updateOneBy(
          { id: customerValuePack.id },
          {
            retryCount: customerValuePack.retryCount + 1,
          },
        );
      }
      await this.add({ customerValuePackId: options.customerValuePackId });
    } catch (error) {
      await this.storeErrorRemark({ customerValuePackId: options.customerValuePackId }, error);
    }
  }

  public async process({ customerValuePackId }: PayloadType): Promise<boolean> {
    await Utils.addRandomDelay();
    const customerValuePack = await CustomerValuePack.find(customerValuePackId);
    if (!customerValuePack) {
      return false;
    }

    try {
      if (customerValuePack?.transactionStatus === PaymentTransactionStatusEnum.SUCCESS) {
        return true;
      }

      const wasCustomerValuePackDeleted = await ValuePackService.getRemovedCustomerValuePack(
        customerValuePack.valuePackId,
        customerValuePack.customerId,
      );

      const { dashboardUrl, expiryDate } = await ValuePackService.generateValuePackDashboardUrlAndExpiry(
        customerValuePack.customerId,
        customerValuePack.valuePackId,
        customerValuePack.id,
        wasCustomerValuePackDeleted,
      );

      if (!dashboardUrl) {
        throw ThriweErrorEnum.VALUE_PACK_DASHBOARD_URL_NOT_FOUND;
      }

      if (!expiryDate) {
        throw ThriweErrorEnum.VALUE_PACK_EXPIRY_DATE_NOT_FOUND;
      }

      await ValuePackService.createCustomerTimeline({
        customerId: customerValuePack.customerId,
        status: TimelineStatusEnum.VALUE_PACK_PURCHASED,
        valuePackId: customerValuePack.valuePackId,
      });

      const meta = Object.assign({}, customerValuePack.meta, { dashboardUrl });
      await CustomerValuePack.updateOneBy(
        { id: customerValuePack.id },
        {
          transactionStatus: PaymentTransactionStatusEnum.SUCCESS,
          startDate: DateTime.local(),
          expiryDate: expiryDate ? DateTime.fromISO(expiryDate) : undefined,
          meta,
        },
      );

      Event.emit('singular:purchased_brand_pack_details', {
        customerId: customerValuePack.customerId,
        orderId: customerValuePack.orderId,
      });

      Event.emit('clevertap:purchased_brand_pack_details', {
        customerId: customerValuePack.customerId,
        orderId: customerValuePack.orderId,
      });

      Event.emit('clevertap:value_pack_assigned_status_pg', {
        customerId: customerValuePack.customerId,
        customerValuePackId: customerValuePack.id,
        orderId: customerValuePack.orderId,
      });

      if (customerValuePack && !customerValuePack.invoiceNumber) {
        await ValuePackService.generateValuePackInvoice(customerValuePack.customerId, {
          valuePackId: customerValuePack.valuePackId,
          isComplementary: customerValuePack.meta?.isComplementary,
        });
      }

      return true;
    } catch (error) {
      await this.storeErrorRemark({ customerValuePackId: customerValuePack.id }, error);
      return false;
    }
  }
}

export default new ThriweQueue();
