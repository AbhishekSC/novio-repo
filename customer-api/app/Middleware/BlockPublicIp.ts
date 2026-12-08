import type { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import ForbiddenException from 'App/Exceptions/ForbiddenException';
import Utils from 'App/Utils/Utils';

export default class BlockPublicIp {
  public async handle({ request }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const url = request.url();
    const shouldBlock = url.startsWith('/novio-api');
    if (shouldBlock && !Utils.isIpV4PrivateAddress(request.ip())) {
      throw new ForbiddenException('Access Denied');
    }
    await next();
  }
}
