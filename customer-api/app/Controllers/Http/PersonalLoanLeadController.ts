import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import PersonalLoanLeadService from 'App/Services/PersonalLoanLeadService';
import CreatePersonalLoanLeadRequestValidator from 'App/Validators/Requests/CreatePersonalLoanLeadRequestValidator';

export default class PersonalLoanLeadController {
  @RequestValidator(CreatePersonalLoanLeadRequestValidator)
  public async createLead({ request, response }: HttpContextContract): Promise<void> {
    const { lenderId, customerCode } = request.all();
    const { redirectUrl } = await PersonalLoanLeadService.createPersonalLoanLead(customerCode, { lenderId });
    return response.redirect(redirectUrl);
  }
}
