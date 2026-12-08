import OnArrivalRequestResponseLog from 'App/Models/OnArrivalRequestResponseLog';
import PaymentWebhookApiService, {
  PaymentWebhookRequestDataType,
  PaymentWebhookResponseDataType,
} from './PaymentWebhook';
import RefundWebhookApiService, { RefundWebhookRequestDataType, RefundWebhookResponseDataType } from './RefundWebhook';
import { OnArrivalWebhookTypeEnum } from './contracts';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';

class OnArrivalApiService {
  private getMonitoringCode(webhookType: OnArrivalWebhookTypeEnum): MonitoringCode {
    const codeMapping = {
      [OnArrivalWebhookTypeEnum.PAYMENT]: MonitoringCode.ON_ARRIVAL_PAYMENT_WEBHOOK,
      [OnArrivalWebhookTypeEnum.REFUND]: MonitoringCode.ON_ARRIVAL_REFUND_WEBHOOK,
    };
    return codeMapping[webhookType];
  }

  public async sendPaymentWebhook(data: PaymentWebhookRequestDataType): Promise<PaymentWebhookResponseDataType> {
    const service = new PaymentWebhookApiService();
    const result = await service.call(data);

    const bookingTransactionId = parseInt(data.paymentId);
    const bookingTransaction = await RewardServiceReadClient.getBookingTransactionById(bookingTransactionId);

    await OnArrivalRequestResponseLog.validateCreate({
      webhookType: OnArrivalWebhookTypeEnum.PAYMENT,
      customerId: bookingTransaction?.customerId,
      bookingTransactionId,
      request: data,
      requestRaw: result.requestRaw,
      responseRaw: result.responseRaw,
      response: result.response,
      responseTime: result.responseTime,
      statusCode: result.statusCode,
    });

    const isSuccess = result.statusCode >= 200 && result.statusCode < 300;
    MonitoringService.logMetric({
      code: this.getMonitoringCode(OnArrivalWebhookTypeEnum.PAYMENT),
      responseTime: result.responseTime,
      status: isSuccess ? 'success' : 'error',
      payload: data,
      response: result.response,
      error: isSuccess ? undefined : result.response,
    });

    return result.response as PaymentWebhookResponseDataType;
  }

  public async sendRefundWebhook(
    data: RefundWebhookRequestDataType & { refundSubTransactionId?: number },
  ): Promise<RefundWebhookResponseDataType> {
    const service = new RefundWebhookApiService();
    const result = await service.call(data);

    const bookingTransactionId = parseInt(data.paymentId);
    const bookingTransaction = await RewardServiceReadClient.getBookingTransactionById(bookingTransactionId);

    await OnArrivalRequestResponseLog.validateCreate({
      webhookType: OnArrivalWebhookTypeEnum.REFUND,
      customerId: bookingTransaction?.customerId,
      bookingTransactionId,
      refundSubTransactionId: data.refundSubTransactionId,
      request: data,
      requestRaw: result.requestRaw,
      responseRaw: result.responseRaw,
      response: result.response,
      responseTime: result.responseTime,
      statusCode: result.statusCode,
    });

    const isSuccess = result.statusCode >= 200 && result.statusCode < 300;
    MonitoringService.logMetric({
      code: this.getMonitoringCode(OnArrivalWebhookTypeEnum.REFUND),
      responseTime: result.responseTime,
      status: isSuccess ? 'success' : 'error',
      payload: data,
      response: result.response,
      error: isSuccess ? undefined : result.response,
    });

    return result.response as RefundWebhookResponseDataType;
  }
}

export default new OnArrivalApiService();
