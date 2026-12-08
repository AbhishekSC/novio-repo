import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import BureauService, { UpdateBureauPayloadType, UpdateBureauResponseType } from 'App/Services/BureauService';
import UpdateBureauReportRequestValidator from 'App/Validators/Requests/UpdateBureauReportRequestValidator';

export default class BureauController {
  @RequestValidator(UpdateBureauReportRequestValidator)
  public async handleBureauReportFromCallback({ request }: HttpContextContract): Promise<UpdateBureauResponseType> {
    const data = request.all();
    return BureauService.handleBureauReportFromCallback(data as UpdateBureauPayloadType);
  }
}
