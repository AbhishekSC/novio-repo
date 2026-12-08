import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import Customer from 'App/Models/Customer';
import CustomerDevice from 'App/Models/CustomerDevice';
import CustomerDeviceHistory from 'App/Models/CustomerDeviceHistory';
import Mobile from 'App/Models/Mobile';
import { AppPlatform } from 'Contracts/enums/Core';
import { DateTime } from 'luxon';
import NovioUpiService from 'App/Services/Upi/NovioUpiService';

export type OsSupportCheckResponseType = {
  isOutdated: boolean;
  isSupported: boolean;
  supportEndDate: string | null;
  androidMinSupportedVersion: number;
};

export type MobileDetailsResponseType = {
  iosVendorId?: string;
  androidId?: string;
  androidSetId?: string;
  androidAdvId?: string;
  osVersion?: string;
  platform?: string;
  appsFlyerId?: string;
  appInstanceId?: string;
};

class CustomerDeviceService {
  private SDK_MIN_SUPPORTED_EXPIRY_DATE = '2023-04-01';

  private SDK_MIN_SUPPORTED_VERSION = 26;

  private ANDROID_MIN_SUPPORTED_VERSION = 8;

  private async setDeviceForCustomerAndSendToKafka(
    customer: Customer,
    mobile: number,
    values: Partial<ModelAttributes<CustomerDevice>>,
  ): Promise<void> {
    await NovioUpiService.sendUpiCustomerDetailsToKafka({
      novioCode: customer.code,
      mobile,
      fullName: customer.fullName,
      deviceInfo: {
        platform: values.platform,
        deviceId: values.deviceId,
        token: values?.token || '',
        appVersion: values.deviceInfo?.appVersion || '',
        osVersion: values.deviceInfo?.osVersion || '',
      },
    });
  }

  public async setDeviceForCustomer(
    customer: Customer,
    mobile: number,
    values: Partial<ModelAttributes<CustomerDevice>>,
  ): Promise<CustomerDevice> {
    const { id: customerId } = customer;
    await CustomerDevice.deleteBy({ customerId });
    const customerDevice = await CustomerDevice.validateCreate({
      customerId,
      ...values,
    });
    await this.setDeviceForCustomerAndSendToKafka(customer, mobile, values);
    await CustomerDeviceHistory.validateCreate({
      customerId,
      deviceId: customerDevice.deviceId,
      platform: customerDevice.platform,
      deviceInfo: customerDevice.deviceInfo,
      androidId: customerDevice.androidId,
      androidSetId: customerDevice.androidSetId,
      androidAdvId: customerDevice.androidAdvId,
      appsFlyerId: customerDevice.appsFlyerId,
      appInstanceId: customerDevice.appInstanceId,
    });
    return customerDevice;
  }

  public checkOsSupport(sdkVersion: number): OsSupportCheckResponseType {
    let isOutdated = false;
    let isSupported = true;
    let supportEndDate = null;

    if (sdkVersion < this.SDK_MIN_SUPPORTED_VERSION) {
      const expiryDate = DateTime.fromFormat(this.SDK_MIN_SUPPORTED_EXPIRY_DATE, 'yyyy-MM-dd');

      isOutdated = true;
      isSupported = expiryDate.diffNow('days').days >= 0;
      supportEndDate = this.SDK_MIN_SUPPORTED_EXPIRY_DATE;
    }

    return {
      isOutdated,
      isSupported,
      supportEndDate,
      androidMinSupportedVersion: this.ANDROID_MIN_SUPPORTED_VERSION,
    };
  }

  public async getDeviceInformation(mobile: number): Promise<MobileDetailsResponseType | null> {
    const mobileInfo = await Mobile.findOneBy({ mobile });
    if (!mobileInfo) {
      return null;
    }
    const customerId = mobileInfo.customerId;

    const deviceInformation = await CustomerDevice.findOneBy({ customerId });
    if (!deviceInformation) {
      return null;
    }

    return {
      androidId: deviceInformation?.androidId,
      androidSetId: deviceInformation?.androidSetId,
      iosVendorId: deviceInformation?.deviceId,
      androidAdvId: deviceInformation?.androidAdvId,
      osVersion: String(deviceInformation?.deviceInfo.osVersion),
      platform: deviceInformation?.platform,
      appsFlyerId: deviceInformation?.appsFlyerId,
      appInstanceId: deviceInformation?.appInstanceId,
    };
  }

  public async isAndroidDevice(customer: Customer): Promise<boolean> {
    const deviceInformation = await CustomerDevice.findOneBy({ customerId: customer?.id });
    return deviceInformation?.platform === AppPlatform.ANDROID;
  }
}

export default new CustomerDeviceService();
