import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { safeParse, safeStringify } from '@poppinss/utils';
import { RequestContract } from '@ioc:Adonis/Core/Request';
import Utils from 'App/Utils/Utils';

export default class RequestResponseCaseConverter {
  public async handle({ params, request, response }: HttpContextContract, next: () => Promise<void>): Promise<void> {
    request.updateBody(Utils.toCamelCase(request.all()));
    request.updateQs(Utils.toCamelCase(params));

    await next();

    if (this.canConvertCase(request)) {
      try {
        const body = response.lazyBody[0];
        if (typeof body === 'object') {
          const parsedBody = safeParse(safeStringify(body));
          const transformedResponse = Utils.toSnakeCase(parsedBody);
          response.send(transformedResponse);
        }
      } catch (error) {}
    }
  }

  private canConvertCase(request: RequestContract): boolean {
    const routeIgnoreList = ['docs.specs'];
    return !request.matchesRoute(routeIgnoreList);
  }
}
