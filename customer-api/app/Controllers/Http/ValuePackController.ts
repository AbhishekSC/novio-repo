import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import ValuePackService from 'App/Services/ValuePackService';
import ValuePackDetailRequestValidator from 'App/Validators/Requests/ValuePackDetailRequestValidator';
import ValuePackFaqRequestValidator from 'App/Validators/Requests/ValuePackFaqRequestValidator';
import ValuePackListRequestValidator from 'App/Validators/Requests/ValuePackListRequestValidator';
import ValuePackPurchasedRequestValidator from 'App/Validators/Requests/ValuePackPurchasedRequestValidator';
import {
  PurchasedValuePackApiResponseType,
  ThriweStatusResponseDataType,
  ValuePackGroupType,
  ValuePackListApiResponse,
  ValuePackPurchaseResponseType,
  ValuePackPurchaseStatusApiResponseType,
  ValuePackType,
} from 'Contracts/types/ValuePack';
import fs from 'fs';

export default class ValuePackController {
  @RequestValidator(ValuePackListRequestValidator)
  public async getAllValuePacks({ auth, request }: HttpContextContract): Promise<ValuePackListApiResponse> {
    const { categories, sort, grouped } = request.body();
    return ValuePackService.getAllValuePacks(auth.user as Mobile, { categories, sort, grouped });
  }

  @RequestValidator(ValuePackDetailRequestValidator)
  public async getValuePackDetails({ auth, request }: HttpContextContract): Promise<ValuePackGroupType | null> {
    const { valuePackId, groupId } = request.all();
    return ValuePackService.getValuePackDetails(auth.user as Mobile, { valuePackId, groupId });
  }

  @RequestValidator(ValuePackFaqRequestValidator)
  public async getValuePackFaqs({
    auth,
    request,
  }: HttpContextContract): Promise<{ question: string; answer: string }[]> {
    const { groupId, valuePackId } = request.all();
    return ValuePackService.getValuePackFaqs(auth.user as Mobile, { groupId, valuePackId });
  }

  public async purchaseValuePack({ auth, request }: HttpContextContract): Promise<ValuePackPurchaseResponseType> {
    const { valuePackId, isTermsAccepted } = request.all();
    return ValuePackService.purchaseValuePack(auth.user as Mobile, { valuePackId, isTermsAccepted });
  }

  public async getValuePackTransactionStatus({
    auth,
    request,
  }: HttpContextContract): Promise<ValuePackPurchaseStatusApiResponseType> {
    const { orderId } = request.all();
    return ValuePackService.getValuePackTransactionStatus(auth.user as Mobile, { orderId });
  }

  @RequestValidator(ValuePackPurchasedRequestValidator)
  public async getPurchasedValuePacks({
    auth,
    request,
  }: HttpContextContract): Promise<PurchasedValuePackApiResponseType | ValuePackType | null> {
    const { valuePackId } = request.all();
    return ValuePackService.getPurchasedValuePacks(auth.user as Mobile, valuePackId);
  }

  public async getSpecialOfferValuePacks({ auth, request }: HttpContextContract): Promise<ValuePackType[]> {
    const { offerId } = request.all();
    return ValuePackService.getSpecialOfferValuePacks(auth.user as Mobile, offerId);
  }

  public async purchaseSpecialOfferValuePack({
    auth,
    request,
  }: HttpContextContract): Promise<ValuePackPurchaseResponseType> {
    const { offerId, valuePackId, isTermsAccepted } = request.all();
    return ValuePackService.purchaseSpecialOfferValuePack(auth.user as Mobile, {
      offerId,
      valuePackId,
      isTermsAccepted,
      isComplementary: true,
    });
  }

  public async ShareValuePack({
    request,
    auth,
  }: HttpContextContract): Promise<{ shareableText: string; shareableTextHTML: string }> {
    const { valuePackId, groupId } = request.body();
    return ValuePackService.shareValuePack(auth.user as Mobile, { valuePackId, groupId });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async getValuePackInvoice({ auth, request, response }: HttpContextContract): Promise<any> {
    const { valuePackId } = request.all();
    const { pdfData, filename } = await ValuePackService.getValuePackInvoice(auth.user as Mobile, { valuePackId });
    await fs.promises.writeFile(filename, pdfData, 'binary');

    response.header('Content-Type', 'application/pdf');
    response.header('Content-Disposition', `attachment; filename=${filename}`);
    response.download(filename);

    response.response.on('finish', async () => {
      await fs.promises.unlink(filename);
    });
  }

  public async getThriweStatus({ auth, request }: HttpContextContract): Promise<ThriweStatusResponseDataType> {
    const { orderId } = request.all();
    return ValuePackService.getThriweStatus(auth.user as Mobile, orderId);
  }
}
