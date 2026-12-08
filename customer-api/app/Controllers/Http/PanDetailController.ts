import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

import _ from 'lodash';

import RequestValidator from 'App/Decorators/RequestValidator';
import { SignzyErrorResponse } from 'App/Libraries/Signzy/Base';
import PanDetailService, { PanDetailResponse, VerifyPanPayloadType } from 'App/Services/PanDetailService';
import PanDetailRequestValidator from 'App/Validators/Requests/PanDetailRequestValidator';
import Utils from 'App/Utils/Utils';
import VerifyPanRequestValidator from 'App/Validators/Requests/VerifyRequestValidator';
import { VerifyPanResponseDataType } from 'App/Libraries/CredilioApi/VerifyPan';
import Mobile from 'App/Models/Mobile';

export default class PanDetailController {
  @RequestValidator(PanDetailRequestValidator)
  public async getPanDetail({ auth, request }: HttpContextContract): Promise<
    Partial<PanDetailResponse & SignzyErrorResponse> & {
      captureLastName: boolean;
      captureFirstName: boolean;
      isEditable: boolean;
      skipPanVerificationMessage: string;
      skipPanVerificationFullNameMessage: string;
      skipPanVerificationFirstNameMessage: string;
      skipPanVerificationLastNameMessage: string;
    }
  > {
    const { pan } = request.all() as { pan: string };
    const panDetails = await PanDetailService.getPanDetail(auth.user.id, pan?.toUpperCase());
    const skipPanVerification = !panDetails || Utils.isEmptyObject(panDetails);
    const captureLastName = skipPanVerification ? true : (panDetails.name as string).split(' ').length <= 1;
    const captureFirstName = skipPanVerification ? true : (panDetails.name as string).split(' ')[0] === '';

    return {
      ...panDetails,
      name: _.startCase(_.lowerCase(panDetails.name)),
      firstName: _.startCase(_.lowerCase(panDetails.firstName)),
      middleName: _.startCase(_.lowerCase(panDetails.middleName)),
      lastName: _.startCase(_.lowerCase(panDetails.lastName)),
      captureLastName,
      captureFirstName,
      isEditable: true,
      skipPanVerificationMessage: skipPanVerification ? 'Enter name as per PAN Card to avoid rejection.' : '',
      skipPanVerificationFullNameMessage: skipPanVerification ? 'Enter name as per PAN Card to avoid rejection.' : '',
      skipPanVerificationFirstNameMessage: captureFirstName ? "Couldn't fetch your first name" : '',
      skipPanVerificationLastNameMessage: captureLastName ? "Couldn't fetch your last name" : '',
    };
  }

  @RequestValidator(VerifyPanRequestValidator)
  public async verifyPan({ auth, request }: HttpContextContract): Promise<VerifyPanResponseDataType> {
    const { pan } = request.all() as VerifyPanPayloadType;
    return PanDetailService.verifyCustomerPan(auth.user as Mobile, { pan: pan?.toUpperCase() });
  }
}
