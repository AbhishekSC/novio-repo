import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Mobile from 'App/Models/Mobile';
import CustomerBureauService, {
  BureauReportResponseType,
  RefreshBureauReportType,
} from 'App/Services/CustomerBureauService';

export default class CustomerBureauController {
  public async getBureauReport({ auth }: HttpContextContract): Promise<BureauReportResponseType> {
    return CustomerBureauService.getProcessedBureauReport({ customerId: (auth.user as Mobile)?.customerId });
  }

  public async refreshBureauReport({ auth }: HttpContextContract): Promise<RefreshBureauReportType> {
    return CustomerBureauService.refreshBureauReport((auth.user as Mobile)?.customerId);
  }
}
