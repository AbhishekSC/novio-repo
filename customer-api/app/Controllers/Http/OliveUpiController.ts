import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';

import Mobile from 'App/Models/Mobile';
import OliveUpiEventLogRequestValidator from 'App/Validators/Requests/OliveUpiEventLogRequestValidator';
import { SuccessType } from 'Contracts/types/Core';
import { InitiateOliveUpiResponseType } from 'Contracts/types/OliveUpi';
import UpiProxyService from '../Proxy/UpiProxyServer';
import CustomerService from 'App/Services/CustomerService';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { IncomingHttpHeaders } from 'node:http';

export default class OliveUpiController {
  private headers(headers: IncomingHttpHeaders): Record<string, unknown> {
    return {
      'content-type': 'application/json',
      'x-app-version': headers['x-app-version'],
      'x-api-key': headers['x-api-key'],
      accept: 'application/json',
    };
  }

  public async initiate({ auth, request }: HttpContextContract): Promise<InitiateOliveUpiResponseType> {
    const user = auth.user as Mobile;
    const customer = await CustomerService.getCustomer({ mobile: user });
    const eligibleForUpi = await CustomerService.eligibleForUpi(customer);
    if (!eligibleForUpi) {
      throw new UnProcessableException(
        `You're not eligible for this feature. Please contact support`,
        'USER_NOT_ELIGIBLE',
      );
    }
    return UpiProxyService.forward<InitiateOliveUpiResponseType>({
      method: 'GET',
      path: '/customer/v1/upi/initiate',
      headers: {
        ...this.headers(request.headers()),
        'x-novio-code': customer.code,
      },
    });
  }

  public async consumeWebhook({ request }: HttpContextContract): Promise<SuccessType> {
    const payload = request.all();
    const url = request.url();

    return UpiProxyService.forward<SuccessType>({
      method: 'POST',
      path: url,
      body: payload,
      headers: {
        ...this.headers(request.headers()),
        'content-type': 'application/json',
      },
    });
  }

  @RequestValidator(OliveUpiEventLogRequestValidator)
  public async OliveUpiEvent({ auth, request }: HttpContextContract): Promise<SuccessType> {
    const payload = request.all();
    const user = auth.user as Mobile;
    const customer = await CustomerService.getCustomer({ mobile: user });
    return UpiProxyService.forward<SuccessType>({
      method: 'POST',
      path: '/customer/v1/upi/event',
      body: payload,
      headers: {
        ...this.headers(request.headers()),
        'x-novio-code': customer.code,
      },
    });
  }
}
