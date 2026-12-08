import GoogleApiRequestResponseLog from 'App/Models/GoogleApiRequestResponseLog';
import IntegrityVerdictsService from './IntegrityVerdicts';
import { GoogleApiStepEnum } from 'Contracts/enums/DeviceSecurity';
import { GooglePlayVerdictsResponseType } from 'Contracts/types/DeviceSecurity';

class GooglePlayService {
  public async verifyPlayIntegrityToken({
    deviceId,
    integrityToken,
  }: {
    deviceId: string;
    integrityToken: string;
  }): Promise<{ response?: GooglePlayVerdictsResponseType; error?: Record<string, unknown> }> {
    const requestPayload = { integrityToken };
    let errorDetails;
    const hrStart = process.hrtime.bigint();

    let integrityVerdictsResponse;
    try {
      const integrityVerdictsService = new IntegrityVerdictsService();
      integrityVerdictsResponse = await integrityVerdictsService.call(requestPayload);
    } catch (error) {
      errorDetails = { error };
    }

    const hrEnd = process.hrtime.bigint();
    const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

    await GoogleApiRequestResponseLog.validateCreate({
      deviceId,
      step: GoogleApiStepEnum.INTEGRITY_VERDICT,
      request: requestPayload,
      ...integrityVerdictsResponse,
      errorDetails,
      responseTime,
    });

    return {
      response: integrityVerdictsResponse?.response as GooglePlayVerdictsResponseType,
      error: errorDetails,
    };
  }
}

export default new GooglePlayService();
