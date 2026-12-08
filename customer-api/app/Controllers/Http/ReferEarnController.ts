import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import ReferEarnService, {
  ReferEarnDetailsResponse,
  ReferEarnHistoryResponse,
  ReferEarnViewResponse,
} from '../../Services/ReferEarnService';
import ReferEarnHistoryListRequestValidator from 'App/Validators/Requests/ReferEarnHistoryListRequestValidator';

export default class ReferEarnController {
  public async details({ auth }: HttpContextContract): Promise<ReferEarnDetailsResponse> {
    return ReferEarnService.getReferEarnDetails(auth.user as Mobile);
  }

  @RequestValidator(ReferEarnHistoryListRequestValidator)
  public async historyList({ auth, request }: HttpContextContract): Promise<ReferEarnHistoryResponse> {
    const { page = 1, limit = 20 } = request.all();
    return ReferEarnService.getReferEarnHistoryList(auth.user as Mobile, Number(page), Number(limit));
  }

  public async view({ auth }: HttpContextContract): Promise<ReferEarnViewResponse> {
    return ReferEarnService.getReferEarnView(auth.user as Mobile);
  }
}
