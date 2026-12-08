import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import VoucherMasterService, {
  PurchasedVoucherDetailsType,
  VoucherDetailsType,
} from 'App/Services/VoucherMasterService';
import PurchasedVoucherDetailsRequestValidator from 'App/Validators/Requests/PurchasedVoucherDetailsRequestValidator';
import VoucherRequestValidator from 'App/Validators/Requests/VoucherRequestValidator';

import { RequestHeaderEnum } from 'Contracts/enums/Core';

import RewardServiceVoucherClient from 'App/Services/RewardServiceVoucherClient';

export default class VoucherMasterController {
  @RequestValidator(VoucherRequestValidator)
  public async getVoucherDetails({ request, auth }: HttpContextContract): Promise<VoucherDetailsType[]> {
    const { voucherId } = request.all();
    const appVersion = request.header(RequestHeaderEnum.X_APP_VERSION) as string;
    
    // Step 3 Migration: Proxy entirely to reward-service!
    // (Discovery logic was removed here, as reward-service handles listing anyway)
    return RewardServiceVoucherClient.getVoucherDetails((auth.user as Mobile).customerId, voucherId, appVersion);
  }

  @RequestValidator(PurchasedVoucherDetailsRequestValidator)
  public async getPurchasedVoucherDetails({
    request,
    auth,
  }: HttpContextContract): Promise<PurchasedVoucherDetailsType> {
    const { transactionId } = request.all();
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || undefined;
    return VoucherMasterService.getPurchasedVoucherDetails(transactionId, auth.user as Mobile, appVersion);
  }
}
