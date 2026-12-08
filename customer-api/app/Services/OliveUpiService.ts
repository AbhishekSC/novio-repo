import Mobile from 'App/Models/Mobile';
import CustomerService from './CustomerService';
import { InitiateOliveUpiResponseType, OliveUpiWebhookEncryptedPayloadType } from 'Contracts/types/OliveUpi';
import OliveService from 'App/Libraries/OliveUpi';
import { AppPlatform, ResponseStatusEnum, OliveUpiEventWhiteList } from 'Contracts/enums/Core';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { SuccessType } from 'Contracts/types/Core';
import OliveUpiQueue from 'App/Queues/OliveUpiQueue';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';
import CustomerDevice from 'App/Models/CustomerDevice';
import Utils from 'App/Utils/Utils';
import OliveUpiEventLog from 'App/Models/OliveUpiEventLog';
import Event from '@ioc:Adonis/Core/Event';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import Customer from 'App/Models/Customer';
import UpiTransaction from 'App/Models/UpiTransaction';
import { OliveUpiApiFeatureEnum, OliveUpiApiSubFeatureEnum, UpiStatusEnum } from 'Contracts/enums/OliveUpi';
import CleverTapQueue from 'App/Queues/CleverTapQueue';
import MixPanelQueue from 'App/Queues/MixPanelQueue';

class OliveUpiService {
  public async initiate(user: Mobile): Promise<InitiateOliveUpiResponseType> {
    const customer = await CustomerService.getCustomer({ mobile: user });

    const eligibleForUpi = await CustomerService.eligibleForUpi(customer);
    if (!eligibleForUpi) {
      throw new UnProcessableException(
        `You're not eligible for this feature. Please contact support`,
        'USER_NOT_ELIGIBLE',
      );
    }

    const generateTokenData = await OliveService.generateToken(customer);

    if (generateTokenData.status === ResponseStatusEnum.FAILED) {
      throw new UnProcessableException('Something went wrong. Please try again later');
    }

    if (!generateTokenData.request || !generateTokenData.response) {
      throw new UnProcessableException('Something went wrong. Please try again later');
    }
    const configValues = OliveService.getconfigKeys();

    const customerDevice = await CustomerDevice.findOneBy({ customerId: customer.id });
    if (!customerDevice) {
      throw new UnProcessableException('Customer device not found');
    }
    const appId = Utils.isProduction()
      ? customerDevice.platform === AppPlatform.IOS
        ? 'com.novio.customer.ios'
        : 'com.novio.customer'
      : 'com.olive.dcb';

    const request = generateTokenData.request;
    const response = generateTokenData.response?.data;

    return {
      success: true,
      data: {
        customerEmail: customer.email || 'dummy@credilio.in',
        uniqueCustomerId: request.uniqueCustomerId,
        mobileNumber: `91${customer.mobile.mobile}`,
        timestamp: request.timestamp,
        uniqueTransactionId: request.uniqueTransactionId,
        merchantChannelId: request.merchantChannelId as string,
        subMerchantId: request.subMerchantId,
        merchantMccCode: response?.merchantMccCode,
        merchantId: request.merchantId,
        merchantChecksum: request.merchantChecksum,
        customerName: customer.fullName,
        merchantAuthToken: response?.merchantauthtoken,
        config: { ...configValues, appId },
      },
    };
  }

  public async consumeWebhook(
    transactionId: string,
    payload: OliveUpiWebhookEncryptedPayloadType,
    url?: string,
  ): Promise<SuccessType> {
    try {
      const oliveUpiWebhookLog = await OliveUpiWebhookLog.validateCreate({
        transactionId,
        responseEncrypted: payload,
        retryCount: 0,
        url,
      });
      await OliveUpiQueue.send(oliveUpiWebhookLog);
      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
      };
    }
  }

  public async OliveUpiEvent(user: Mobile, payload: Record<string, unknown>): Promise<SuccessType> {
    const customer = await CustomerService.getCustomer({ mobile: user });
    await OliveUpiEventLog.validateCreate({
      customerId: customer.id,
      eventData: {
        ...payload,
      },
      mode: (payload.mode as string) || '',
    });

    const parsedEventData = this.parseJsonString(payload.data as string);
    const eventName = parsedEventData?.eventName as string | undefined;

    if (eventName && OliveUpiEventWhiteList.includes(eventName?.toLowerCase())) {
      Event.emit('mixpanel:olive_upi_event', {
        customerId: customer.id,
        step: MixPanelEventsEnum.OLIVE_UPI_EVENT,
        oliveUpiEventData: parsedEventData,
        eventName,
      });

      Event.emit('clevertap:olive_upi_event', {
        customerId: customer.id,
        step: CleverTapEventEnum.OLIVE_UPI_EVENT,
        oliveUpiEventData: parsedEventData,
        eventName,
      });
    }
    return { success: true };
  }

  private parseJsonString(data: string, maxDepth = 3): Record<string, unknown> {
    let parsed: unknown = data;
    let depth = 0;
    try {
      while (typeof parsed === 'string' && depth < maxDepth) {
        if (!Utils.isValidJSONString(parsed)) {
          break;
        }
        parsed = JSON.parse(parsed);
        depth++;
      }
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (typeof parsed[0] === 'object' && parsed[0] !== null) {
          return parsed[0] as Record<string, unknown>;
        }
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return {};
    } catch (error) {
      return {};
    }
  }

  public async enableCustomerUpi(customer: Customer): Promise<void> {
    if (customer.meta?.showUpi === 'true' && customer.isUpiActive === true) {
      return;
    }

    const upiStatus = await this.resolveUpiStatus(customer.id);

    await Promise.all([
      Customer.validateUpdate(customer.id, {
        meta: { ...customer.meta, showUpi: 'true' },
        isUpiActive: true,
        upiStatus,
      }),
      CleverTapQueue.send({
        step: CleverTapEventEnum.CUSTOMER_UPI_STATUS,
        eventName: CleverTapEventEnum.CUSTOMER_UPI_STATUS,
        customerId: customer.id,
        oliveUpiEventData: { upi_status: upiStatus },
      }),
      MixPanelQueue.send({
        step: MixPanelEventsEnum.CUSTOMER_UPI_STATUS,
        eventName: MixPanelEventsEnum.CUSTOMER_UPI_STATUS,
        customerId: customer.id,
        oliveUpiEventData: { upi_status: upiStatus },
      }),
    ]);
  }

  private async resolveUpiStatus(customerId: number): Promise<UpiStatusEnum> {
    const transactions = await UpiTransaction.query()
      .where(UpiTransaction.columnName('customerId'), customerId)
      .where((query) => {
        query
          .where((innerQuery) => {
            innerQuery
              .where(UpiTransaction.columnName('apiFeature'), OliveUpiApiFeatureEnum.DEBIT_PAYMENT)
              .where(UpiTransaction.columnName('apiSubFeature'), OliveUpiApiSubFeatureEnum.PAYMENTS);
          })
          .orWhereIn(UpiTransaction.columnName('apiFeature'), [
            OliveUpiApiFeatureEnum.ACCOUNT_LINKED,
            OliveUpiApiFeatureEnum.VPA_UPDATED,
          ]);
      })
      .select([UpiTransaction.columnName('apiFeature'), UpiTransaction.columnName('apiSubFeature')]);

    const hasActivatedTransaction = transactions.some((transaction) => {
      return (
        transaction.apiFeature === OliveUpiApiFeatureEnum.DEBIT_PAYMENT &&
        transaction.apiSubFeature === OliveUpiApiSubFeatureEnum.PAYMENTS
      );
    });

    if (hasActivatedTransaction) {
      return UpiStatusEnum.ACTIVATED;
    }

    const hasRegisteredTransaction = transactions.some((transaction) => {
      return [OliveUpiApiFeatureEnum.ACCOUNT_LINKED, OliveUpiApiFeatureEnum.VPA_UPDATED].includes(
        transaction.apiFeature,
      );
    });

    if (hasRegisteredTransaction) {
      return UpiStatusEnum.REGISTERED;
    }

    return UpiStatusEnum.ENABLED;
  }
}

export default new OliveUpiService();
