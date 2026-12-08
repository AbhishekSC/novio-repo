import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { SimplePaginatorContract } from '@ioc:Adonis/Lucid/Database';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import NovioScoreService from 'App/Services/NovioScoreService';
import { GenerateAudioResponseType } from 'App/Libraries/NovioScore/GenerateAudio';
import { VideoPropsResponseType } from 'App/Libraries/NovioScore/GenerateVideoProps';
import {
  NovioScoreTransactionStatusResponseType,
  PurchaseNovioScorePlanResponseType,
} from 'App/Services/NovioScoreTransactionService';
import NovioScoreTransactionService from 'App/Services/NovioScoreTransactionService';
import PurchaseNovioScorePlanRequestValidator from 'App/Validators/Requests/PurchaseNovioScorePlanRequestValidator';
import { NovioScoreDriverEnum } from 'Contracts/enums/NovioScore';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import {
  NovioScoreDriverResponseType,
  NovioScoreTransactionHistoryType,
  NovioScoreDetailsResponseType,
  NovioScoreNtcDetailsResponseType,
  NovioScorePlansResponseType,
} from 'Contracts/types/NovioScore';
import { GenerateVideoResponseType } from 'App/Libraries/NovioScore';
import { VideoListType } from 'App/Libraries/NovioScore/GetVideoList';
import { GetVideoStatusResponseDataType } from 'App/Libraries/NovioScore/GetVideoStatus';
import NovioScoreTransactionStatusRequestValidator from 'App/Validators/Requests/NovioScoreTransactionStatusRequestValidator';
import GetNovioScoreDriverRequestValidator from 'App/Validators/Requests/GetNovioScoreDriverRequestValidator';
import NovioScoreTransactionHistoryRequestValidator from 'App/Validators/Requests/NovioScoreTransactionHistoryRequestValidator';
import { GenerateNovioScoreStatusEnum } from 'App/Libraries/NovioScore/contracts/enum/core';
import NovioScorePersonalInfoRequestValidator from 'App/Validators/Requests/NovioScorePersonalInfoRequestValidator';
import { unlink } from 'node:fs/promises';

export default class NovioScoreController {
  public async getScreen({
    auth,
  }: HttpContextContract): Promise<{ screen: CustomerScreenEnum; shouldCapturePersonalInfo: boolean }> {
    return NovioScoreService.getScreen(auth.user as Mobile);
  }

  public async getPlans({ auth, request }: HttpContextContract): Promise<NovioScorePlansResponseType> {
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    return NovioScoreService.getPlans(auth.user as Mobile, appVersion, simBindingSignature);
  }

  @RequestValidator(PurchaseNovioScorePlanRequestValidator)
  public async purchasePlan({ request, auth }: HttpContextContract): Promise<PurchaseNovioScorePlanResponseType> {
    const { planId } = request.all();
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    return NovioScoreService.purchasePlan(auth.user as Mobile, planId, appVersion);
  }

  @RequestValidator(NovioScoreTransactionStatusRequestValidator)
  public async getTransactionStatus({
    auth,
    request,
  }: HttpContextContract): Promise<NovioScoreTransactionStatusResponseType> {
    const { orderId } = request.all();
    return NovioScoreTransactionService.getTransactionStatus(auth.user as Mobile, { orderId });
  }

  public async getNovioScoreDetails({ auth, request }: HttpContextContract): Promise<NovioScoreDetailsResponseType> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    return NovioScoreService.getNovioScoreDetails(auth.user as Mobile, simBindingSignature, appVersion);
  }

  public async getNovioScoreNtcDetails({
    auth,
    request,
  }: HttpContextContract): Promise<NovioScoreNtcDetailsResponseType> {
    const simBindingSignature = request.header(RequestHeaderEnum.X_BINDING_SIGNATURE) || '';
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    return NovioScoreService.getNovioScoreNtcDetails(auth.user as Mobile, simBindingSignature, appVersion);
  }

  @RequestValidator(GetNovioScoreDriverRequestValidator)
  public async getNovioScoreDriverDetails({
    auth,
    request,
  }: HttpContextContract): Promise<NovioScoreDriverResponseType> {
    const { creditScoreDriver } = request.all();
    return NovioScoreService.getNovioScoreDriverDetails(auth.user as Mobile, creditScoreDriver as NovioScoreDriverEnum);
  }

  @RequestValidator(NovioScoreTransactionHistoryRequestValidator)
  public async getNovioScoreTransactionHistory({
    auth,
    request,
  }: HttpContextContract): Promise<SimplePaginatorContract<NovioScoreTransactionHistoryType>> {
    const { page, limit, status } = request.all();
    return NovioScoreTransactionService.getNovioScoreTransactionHistory(auth.user as Mobile, page, limit, status);
  }

  public async generateVideo({ auth, request }: HttpContextContract): Promise<GenerateVideoResponseType> {
    const { language } = request.all();
    return NovioScoreService.generateVideo(auth.user as Mobile, { language });
  }

  public async getVideoStatus({ auth }: HttpContextContract): Promise<GetVideoStatusResponseDataType> {
    return NovioScoreService.getVideoStatus(auth.user as Mobile);
  }

  public async getVideoList({
    auth,
  }: HttpContextContract): Promise<{ videoList: (VideoListType & { thumbnail: string })[] }> {
    return NovioScoreService.getVideoList(auth.user as Mobile);
  }

  public async generateAudio({ request }: HttpContextContract): Promise<GenerateAudioResponseType> {
    const { text, language, adminId } = request.all();
    return NovioScoreService.generateAudio(text, language, adminId);
  }

  public async getVideoProps({ request }: HttpContextContract): Promise<VideoPropsResponseType> {
    const { adminId, language, bureauSummary, generateAudio } = request.all();
    return NovioScoreService.getVideoProps({ adminId, language, bureauSummary, generateAudio });
  }

  public async getVideoListAdmin({
    params,
  }: HttpContextContract): Promise<{ videoList: (VideoListType & { thumbnail: string })[] }> {
    const { customerId } = params;
    return NovioScoreService.getVideoListAdmin(customerId);
  }

  public async generatePdfReport({
    auth,
  }: HttpContextContract): Promise<{ url: string; status: GenerateNovioScoreStatusEnum }> {
    return NovioScoreService.generatePdfReport(auth.user as Mobile);
  }

  public async getPdfStatus({
    auth,
  }: HttpContextContract): Promise<{ url: string; status: GenerateNovioScoreStatusEnum }> {
    return NovioScoreService.getPdfStatus(auth.user as Mobile);
  }

  @RequestValidator(NovioScorePersonalInfoRequestValidator)
  public async storePersonalInfo({ auth, request }: HttpContextContract): Promise<{ success: boolean }> {
    const { fullName, pan, birthDate } = request.all();
    return NovioScoreService.storePersonalInfo({
      customerId: (auth.user as Mobile).customerId,
      fullName,
      pan,
      birthDate,
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async getPlanInvoice({ auth, request, response }: HttpContextContract): Promise<void> {
    const { customerNovioScorePlanId } = request.all();
    const filename = await NovioScoreService.getNovioScoreInvoice({
      customerId: (auth.user as Mobile).customerId,
      customerNovioScorePlanId,
    });

    response.header('Content-Type', 'application/pdf');
    response.header('Content-Disposition', `attachment; filename=${filename}`);
    response.download(filename);

    response.response.on('finish', async () => {
      await unlink(filename);
    });
  }
}
