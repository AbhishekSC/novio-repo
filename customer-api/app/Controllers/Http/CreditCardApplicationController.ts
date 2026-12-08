import CreditCardApplicationService, {
  GetCustomerLeadApplicationsType,
} from 'App/Services/CreditCardApplicationService';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Mobile from 'App/Models/Mobile';

class CreditCardApplicationController {
  public async getApplications({ auth }: HttpContextContract): Promise<GetCustomerLeadApplicationsType> {
    return CreditCardApplicationService.getApplications(auth.user as Mobile);
  }
}

export default new CreditCardApplicationController();
