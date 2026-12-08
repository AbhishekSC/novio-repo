import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import AuthorizationException from 'App/Exceptions/AuthorizationException';
import CustomerDataResetService from 'App/Services/CustomerDataResetService';
import Utils from 'App/Utils/Utils';

export default class DataResetAuthMiddleware {
  public async handle(_: HttpContextContract, next: () => Promise<void>): Promise<void> {
    if (Utils.isProduction()) {
      throw new AuthorizationException('Unauthorized access.');
    }

    const isValidUser = await CustomerDataResetService.checkAuth();
    if (!isValidUser) {
      throw new AuthorizationException('Unauthorized access.');
    }

    await next();
  }
}
