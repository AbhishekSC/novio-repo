import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';

import LenderService from 'App/Services/LenderService';
import LenderRequestValidator from 'App/Validators/Requests/LenderRequestValidator';
import { LenderResponseType } from 'Contracts/types/Lender';

export default class LenderController {
  @RequestValidator(LenderRequestValidator)
  public async getAllLenders({ request }: HttpContextContract): Promise<LenderResponseType[]> {
    const { term } = request.all();
    return LenderService.getActiveLendersByName({ term });
  }
}
