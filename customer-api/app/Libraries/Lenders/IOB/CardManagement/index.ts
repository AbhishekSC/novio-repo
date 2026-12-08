import SessionCreationService from './SessionCreation/index';
import CustomerService from 'App/Services/CustomerService';
import Mobile from 'App/Models/Mobile';
import crypto from 'crypto';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import { IobApiStepEnum } from 'Contracts/enums/Iob';
import MonitoringService from 'App/Services/MonitoringService';
import { IobApiStepToMonitoringCodeMap } from '../contracts/constant';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import IobHelper from '../IobHelper';

class CardManagementService {
  /**
   * Generate a 64-character alphanumeric request token
   */
  private generateRequestToken(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const bytes = crypto.randomBytes(64);
    return Array.from(bytes, (byte) => chars[byte % chars.length]).join('');
  }

  public async createSession(mobile: Mobile, deviceId: string): Promise<{ mPinToken: string; requestToken: string }> {
    const customer = await CustomerService.getCustomer({ mobile });
    const iobCustomerDetail = await IobCustomerDetail.query()
      .where('customerId', customer.id)
      .orderBy('id', 'desc')
      .first();
    if (!iobCustomerDetail) {
      throw new UnProcessableException('IOB customer detail not found for the customer.');
    }

    const requestToken = this.generateRequestToken();
    const data = {
      requestToken: requestToken,
      userId: customer.code,
      mobileNo: mobile.mobile.toString(),
      dob: iobCustomerDetail.birthDate ? iobCustomerDetail.birthDate.toFormat('dd/MM/yyyy') : '',
      pan: customer.pan,
      clientDeviceId: deviceId,
    };
    let response;

    try {
      const sessionCreationService = new SessionCreationService();
      response = await sessionCreationService.call(data);

      await IobRequestResponseLog.validateCreate({
        customerId: customer.id,
        iobCustomerDetailId: iobCustomerDetail.id,
        request: data,
        ...response,
        step: IobApiStepEnum.CARD_MGMT_SESSION_CREATION,
      });
    } catch (error) {
      // Log the error for debugging purposes
      await IobHelper.storeErrorLog({
        customerId: customer.id,
        iobCustomerDetailId: iobCustomerDetail.id,
        step: IobApiStepEnum.CARD_MGMT_SESSION_CREATION,
        request: data,
        error,
      });
    }

    const isSuccessResponse = response?.response?.statusCode === '00000' && response?.response?.mpinToken;

    MonitoringService.logMetric({
      code: IobApiStepToMonitoringCodeMap[IobApiStepEnum.CARD_MGMT_SESSION_CREATION],
      status: isSuccessResponse ? 'success' : 'error',
      responseTime: response?.responseTime,
      response: response?.response,
    });

    if (!isSuccessResponse) {
      throw new UnProcessableException('Failed to create session. Please try again later.');
    }

    if (!response?.response?.mpinToken) {
      throw new UnProcessableException('mpinToken is missing in the response.');
    }

    return { mPinToken: response?.response?.mpinToken, requestToken };
  }
}

export default new CardManagementService();
