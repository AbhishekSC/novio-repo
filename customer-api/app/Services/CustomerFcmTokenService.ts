import CustomerDevice from 'App/Models/CustomerDevice';
import Mobile from 'App/Models/Mobile';
import { SuccessType } from 'Contracts/types/Core';

class CustomerFcmTokenService {
  public async updateFCMToken(mobile: number, token: string): Promise<SuccessType> {
    const customerMobile = await Mobile.findBy('mobile', mobile);
    if (!customerMobile) {
      return { success: false };
    }
    const customerDevice = await CustomerDevice.findBy('customerId', customerMobile.customerId);
    if (!customerDevice) {
      return { success: false };
    }

    await CustomerDevice.validateUpdate(customerDevice.id, {
      token,
    });
    return { success: true };
  }
}

export default new CustomerFcmTokenService();
