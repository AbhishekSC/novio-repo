import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Utils from 'App/Utils/Utils';

export default class SecurityHeaders {
  public async handle({ request, response }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    const url = request.url();

    if (url.includes('/docs/')) {
      let csp = response.getHeader('content-security-policy') as string;
      csp = csp
        .replace(/style-src 'self'/, "style-src 'self' 'unsafe-inline'")
        .replace(/script-src 'self'/, "script-src 'self' 'unsafe-inline'")
        .replace(/img-src 'self'/, "img-src 'self' 'unsafe-inline' * data:");

      if (!Utils.isProduction()) {
        const host = request.host();
        if (host?.includes('localhost')) {
          csp = csp.replace(/default-src/, `default-src ${host}`);
        }
      }
      response.header('content-security-policy', csp);
    }

    const origin = request.header('origin');
    let responseOrigin = 'https://api.credilio.in';
    if (origin !== undefined && this.isValidOrigin(origin)) {
      responseOrigin = origin;
    }
    response.header('access-control-allow-origin', responseOrigin);

    response.header('Server', 'None');
    response.header('referrer-policy', 'strict-origin-when-cross-origin');

    await next();
  }

  private isValidOrigin(origin: string): boolean {
    const credilioRegex =
      /^(https:\/\/(dev|qa|uat|vapt|d\d+)?-?(api|admin|customer|advisor)+\.credilio\.(in|co\.in|org|info|net))|(https?:\/\/localhost:\d+)$/gi;

    const novioRegex =
      /^(https:\/\/(dev|qa|uat|vapt|d\d+)?-?(api|admin|customer|advisor)+\.(novio|noviolife)\.(in|co\.in|org|info|net))|(https?:\/\/localhost:\d+)$/gi;

    const ezclRegex = /^(https:\/\/(dev|qa|uat|vapt|d\d+)?-?(api|admin|customer|advisor)+\.easycardsloans\.com)$/gi;

    const allowedList = [
      //Following are external domains
      'https://rbfinance.rbstaging.in',
      'https://oceanone.co.in',
      'https://choiceconnect.in',
      'https://cba.choiceconnect.in',
    ];

    return (
      credilioRegex.test(origin) ||
      novioRegex.test(origin) ||
      ezclRegex.test(origin) ||
      allowedList.includes(origin.toLowerCase())
    );
  }
}
