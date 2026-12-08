import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import DeviceSecurityCheckService from 'App/Services/DeviceSecurityCheckService';
import DeviceSecurityCheckRequestValidator from 'App/Validators/Requests/DeviceSecurityCheckRequestValidator';
import { SecurityCheckResponseType } from 'Contracts/types/DeviceSecurity';

export default class DeviceSecurityCheckController {
  @RequestValidator(DeviceSecurityCheckRequestValidator)
  public async performDeviceSecurityCheck({ request }: HttpContextContract): Promise<SecurityCheckResponseType> {
    const { deviceDetails, securityParameters } = request.all();
    const integrityToken = request.header('Integrity-Token');
    const ipAddress = request.ip()?.split(':')?.[0];
    const headers = request.headers();
    return DeviceSecurityCheckService.performDeviceSecurityCheck({
      deviceDetails,
      securityParameters,
      integrityToken,
      headers,
      ipAddress,
    });
  }
}
