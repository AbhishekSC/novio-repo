import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';

import CreditCardVariantService from 'App/Services/CreditCardVariantService';
import CreditCardVariantRequestValidator from 'App/Validators/Requests/CreditCardVariantRequestValidator';
import { CreditCardVariantResponseType } from 'Contracts/types/CreditCardVariant';

export default class CreditCardVariantController {
  @RequestValidator(CreditCardVariantRequestValidator)
  public async getAllCreditCardVariants({ request }: HttpContextContract): Promise<CreditCardVariantResponseType[]> {
    const { term, lenderId } = request.all();
    return CreditCardVariantService.filterAllActiveCardVariants({ term, lenderId });
  }
}
