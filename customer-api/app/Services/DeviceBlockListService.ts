import DeviceBlockList from 'App/Models/DeviceBlockList';
import { SecurityActionEnum } from 'Contracts/enums/DeviceSecurity';

class DeviceBlockListService {
  public async blockDeviceCheck(deviceId: string): Promise<{
    action: SecurityActionEnum;
    message: string;
    alert: boolean;
  } | null> {
    const isBlocked = await DeviceBlockList.count({ deviceId });

    if (isBlocked) {
      return {
        action: SecurityActionEnum.BLOCK,
        message: 'Device is in blocklist',
        alert: false,
      };
    }

    return null;
  }
}

export default new DeviceBlockListService();
