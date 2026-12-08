import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { PincodeDetailsType } from 'App/Libraries/CredilioApi/PincodeDetails';
import Mobile from 'App/Models/Mobile';
import CreditCardLeadService from 'App/Services/CreditCardLeadService';
import NewLeadRequestValidator from '../../Validators/Requests/NewLeadRequestValidator';
import RequestValidator from 'App/Decorators/RequestValidator';
import { CreditCardLeadRequestType } from 'App/Libraries/CredilioApi/CreditCardLead';
import NewUtmLeadRequestValidator from 'App/Validators/Requests/NewUtmLeadRequestValidator';
import MobileRequestValidator from 'App/Validators/Requests/MobileRequestValidator';
import VerifyOtpRequestValidator from 'App/Validators/Requests/VerifyOtpRequestValidator';

export default class CreditCardLeadController {
  public async getPincodeSuggestions({ auth }: HttpContextContract): Promise<number[]> {
    return CreditCardLeadService.getPincodeSuggestions(auth.user as Mobile);
  }

  public async validatePincode({ auth, request }: HttpContextContract): Promise<PincodeDetailsType> {
    const { pincode } = request.all();
    return CreditCardLeadService.validatePincode(auth.user as Mobile, pincode);
  }

  @RequestValidator(NewLeadRequestValidator)
  public async newLead({ auth, request }: HttpContextContract): Promise<{ redirectUrl: string } | null> {
    const payload = request.all();
    return CreditCardLeadService.newLead(auth.user as Mobile, payload as CreditCardLeadRequestType);
  }

  @RequestValidator(NewUtmLeadRequestValidator)
  public async newUtmLead({ auth, request }: HttpContextContract): Promise<{ success: boolean }> {
    const { creditCardMasterId } = request.all();
    return CreditCardLeadService.newUtmLead(auth.user as Mobile, creditCardMasterId);
  }

  @RequestValidator(MobileRequestValidator)
  public async requestOtp({ auth, request }: HttpContextContract): Promise<{ otp: number | null }> {
    const { mobile } = request.all();
    return CreditCardLeadService.requestOtp(auth.user as Mobile, mobile);
  }

  @RequestValidator(VerifyOtpRequestValidator)
  public async verifyOtp({ auth, request }: HttpContextContract): Promise<{ redirectUrl: string }> {
    const { mobile, otp } = request.all();
    return CreditCardLeadService.verifyOtp(mobile, otp, auth.user as Mobile);
  }
}
