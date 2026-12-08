import { EventsList } from '@ioc:Adonis/Core/Event';
import DeviceSecurityValidationReport from 'App/Reports/DeviceSecurityValidationReport';

export default class DeviceSecurityListener {
  public async triggerDeviceSecurityEmailAlert(
    options: EventsList['trigger:device-security-email-alert'],
  ): Promise<void> {
    const securityReport = new DeviceSecurityValidationReport();
    await securityReport.sendReport({
      deviceSecurityValidationDetailId: options.deviceSecurityValidationDetailId,
      isLoggingEnabled: false,
    });
  }
}
