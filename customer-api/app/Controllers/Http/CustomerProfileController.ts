import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import Customer from 'App/Models/Customer';
import Mobile from 'App/Models/Mobile';
import CustomerService from 'App/Services/CustomerService';

export default class CustomerProfileController {
  public async getCustomerProfile({ auth }: HttpContextContract): Promise<
    Partial<Omit<Customer, 'mobile'>> & {
      mobile: number;
      memberSince: string;
      showSbmNavigation: boolean;
      showDcbNavigation: boolean;
      sbmCardLastFourDigits?: string;
      dcbCardLastFourDigits?: string;
    }
  > {
    return CustomerService.getCustomerProfile(auth.user as Mobile);
  }
}
