import { HttpContext } from '@adonisjs/core/build/standalone';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import Event from '@ioc:Adonis/Core/Event';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';

export type MetricType = {
  code: MonitoringCode;
  status: 'error' | 'success';
  responseTime?: number;
  error?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  response?: Record<string, unknown>;
  attributes?: Partial<{
    sbmWelcomeOfferCount: number;
    customerId: number;
    customerDeviceId: string;
    customerSimSlot: string;
    decryptedDeviceId: string;
    decryptedSimSlot: string;
    simBindingSignature: string;
    simBindingCallbackFrom: string;
    simBindingCallbackHash: string;
    virtualMobileNumber: number | string;
    simBindingProvider: SimBindingServiceProviderEnum;
    orderId: string;
  }>;
};

export class MonitoringService {
  public async logMetric(metric: MetricType): Promise<void> {
    const ctx = HttpContext.get();
    const ip = ctx?.request.ip();
    const statusCode = ctx?.response.getStatus();
    const userId = ctx?.auth?.user?.id;
    const code = metric.code;
    const error = metric?.error;
    const payload = metric?.payload;
    const response = metric?.response;
    const logObject = {
      code,
      ip,
      userId,
      statusCode,
      status: metric?.status,
      context: 'app-monitoring',
      error,
      responseTime: metric?.responseTime,
      attributes: metric?.attributes,
      payload,
      response,
    };
    Event.emit('log-metric', logObject);
  }
}

export default new MonitoringService();
