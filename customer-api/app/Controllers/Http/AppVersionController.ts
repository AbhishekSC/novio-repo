import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import AppVersionService, { AppVersionResponse } from 'App/Services/AppVersionService';
import AppVersionRequestValidator from 'App/Validators/Requests/AppVersionRequestValidator';

export default class AppVersionController {
  @RequestValidator(AppVersionRequestValidator)
  public async checkUpdate({ request }: HttpContextContract): Promise<AppVersionResponse> {
    const { platform, version, sdkVersion = 26 } = request.body();
    return AppVersionService.checkUpdate({ platform, version, sdkVersion });
  }
}
