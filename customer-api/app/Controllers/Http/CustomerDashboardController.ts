import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import CustomerDashboardService, {
  DashboardSectionType,
  NavBarResponseType,
  NeedsAttentionResponseType,
  ResumeJourneyReturnType,
} from 'App/Services/CustomerDashboardService';
import DynamicDashboardSectionRequestValidator from 'App/Validators/Requests/DynamicDashboardSectionRequestValidator';
import GenerateTokenToUrlRequestValidator from 'App/Validators/Requests/GenerateTokenToUrlRequestValidator';

export default class CustomerDashboardController {
  public async needsAttention({ auth }: HttpContextContract): Promise<NeedsAttentionResponseType> {
    return CustomerDashboardService.needsAttention(auth.user as Mobile);
  }

  @RequestValidator(DynamicDashboardSectionRequestValidator)
  public async getDashboard({ request, auth }: HttpContextContract): Promise<DashboardSectionType[]> {
    const { all, sections } = request.all();

    return all === 'true'
      ? CustomerDashboardService.getDynamicDashboard(auth.user as Mobile, sections)
      : CustomerDashboardService.getStaticDashboard();
  }

  public async getNavUrls(): Promise<{
    rblNovio: NavBarResponseType;
    sbm: NavBarResponseType;
    novioRewards: NavBarResponseType;
  }> {
    return CustomerDashboardService.getNavUrls();
  }

  public async d2cResumeJourney({ auth, request }: HttpContextContract): Promise<ResumeJourneyReturnType> {
    const { lenderId } = request.all();
    return CustomerDashboardService.d2cResumeJourney(auth.user as Mobile, { lenderId });
  }

  @RequestValidator(GenerateTokenToUrlRequestValidator)
  public async getTokenUrl({ auth, request }: HttpContextContract): Promise<{
    url: string;
  }> {
    const { target, targetUrl } = request.all();
    return CustomerDashboardService.getTokenUrl(auth.user as Mobile, { target, targetUrl });
  }

  public async getNavbar({ auth }: HttpContextContract): Promise<{
    rblNovio: NavBarResponseType;
  }> {
    return CustomerDashboardService.getNavbar(auth.user as Mobile);
  }
}
