import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import Mobile from 'App/Models/Mobile';
import SbmVisaMigrationService, {
  OustandingPaymentApiResponseType,
  SbmVisaMigrationDataResponseType,
} from 'App/Services/SbmVisaMigrationService';

export type SbmVisaMigrationTokenResponseType = {
  success: boolean;
  data?: {
    url?: string;
    token?: string;
  };
};

export default class SbmVisaMigrationController {
  public async getMigrationToken({
    auth,
  }: HttpContextContract): Promise<OustandingPaymentApiResponseType | SbmVisaMigrationDataResponseType> {
    return SbmVisaMigrationService.getMigrationData(auth.user as Mobile);
  }
}
