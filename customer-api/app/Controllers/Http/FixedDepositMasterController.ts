import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Mobile from 'App/Models/Mobile';
import FixedDepositMasterService, { FixedDepositMasterResponseType } from 'App/Services/FixedDepositMasterService';

export default class FixedDepositMasterController {
  public async getFixedDepositRedirectionLink({ request, auth }: HttpContextContract): Promise<{ url: string }> {
    const { fixedDepositId } = request.all();
    return FixedDepositMasterService.getFixedDepositLink(auth.user as Mobile, { fixedDepositId });
  }

  public async getFixedDepositPageDetails(): Promise<FixedDepositMasterResponseType> {
    return FixedDepositMasterService.getFdLandingPage();
  }

  public async getFixedDepositPortfolioDetails({
    auth,
  }: HttpContextContract): Promise<{ url: string; navBarTitle: string }> {
    return FixedDepositMasterService.getFixedDepositPortfoliolink(auth.user as Mobile);
  }
}
