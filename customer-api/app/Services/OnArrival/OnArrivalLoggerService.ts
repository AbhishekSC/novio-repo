import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import OnArrivalLog from 'App/Models/OnArrivalLog';
import Utils from 'App/Utils/Utils';

class OnArrivalLoggerService {
  public async createLog({
    request,
    customerId,
    bookingTransactionId,
  }: {
    request: HttpContextContract['request'];
    customerId?: number;
    bookingTransactionId?: number;
  }): Promise<OnArrivalLog> {
    const logData = {
      customerId,
      bookingTransactionId,
      endpoint: request.url(),
      method: request.method(),
      requestHeaders: request.headers(),
      requestPayload: request.all(),
      responsePayload: {},
      responseStatusCode: 0,
      responseTimeMs: 0,
      error: false,
      errorMessage: '',
    };

    const log = await OnArrivalLog.validateCreate(logData);
    return log;
  }

  public async updateLog(
    logId: number,
    data: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      responsePayload?: Record<string, any>;
      responseStatusCode?: number;
      responseTimeMs?: number;
      error?: boolean;
      errorMessage?: string;
      bookingTransactionId?: number;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      [key: string]: any;
    },
  ): Promise<void> {
    await OnArrivalLog.updateOneBy({ id: logId }, data);
  }

  public getResponseTime(startTime: bigint): number {
    const endTime = process.hrtime.bigint();
    return Utils.ms(startTime, endTime);
  }
}

export default new OnArrivalLoggerService();
