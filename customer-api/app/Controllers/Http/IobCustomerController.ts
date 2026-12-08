import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import CustomerService from 'App/Services/CustomerService';
import IobCustomerService from 'App/Services/IobCustomerService';
import IobAadhaarEkycRequestValidator from 'App/Validators/Requests/IobAadhaarEkycRequestValidator';
import IobAadhaarOtpRequestValidator from 'App/Validators/Requests/IobAadhaarOtpRequestValidator';
import IobAdditionalInformationRequestValidator from 'App/Validators/Requests/IobAdditionalInformationRequestValidator';
import IobAddressDetailsRequestValidator from 'App/Validators/Requests/IobAddressDetailsRequestValidator';
import IobApplicationDetailsRequestValidator from 'App/Validators/Requests/IobApplicationDetailsRequestValidator';
import IobBankAccountVerificationRequestValidator from 'App/Validators/Requests/IobBankAccountVerificationRequestValidator';
import IobBasicInformationRequestValidator from 'App/Validators/Requests/IobBasicInformationRequestValidator';
import IobCreateSessionRequestValidator from 'App/Validators/Requests/IobCreateSessionRequestValidator';
import IobEmailValidationRequestValidator from 'App/Validators/Requests/IobEmailValidationRequestValidator';
import IobEmploymentDetailsRequestValidator from 'App/Validators/Requests/IobEmploymentDetailsRequestValidator';
import IobNameOnCardRequestValidator from 'App/Validators/Requests/IobNameOnCardRequestValidator';
import IobNomineeDetailsRequestValidator from 'App/Validators/Requests/IobNomineeDetailsRequestValidator';
import IobPanValidationRequestValidator from 'App/Validators/Requests/IobPanValidationRequestValidator';
import IobPincodeMasterRequestValidator from 'App/Validators/Requests/IobPincodeMasterRequestValidator';
import IobSelectFdAmountRequestValidator from 'App/Validators/Requests/IobSelectFdAmountRequestValidator';
import IobSelectReligionRequestValidator from 'App/Validators/Requests/IobSelectReligionRequestValidator';
import IobSelectSocialStatusRequestValidator from 'App/Validators/Requests/IobSelectSocialStatusRequestValidator';
import RazorpayVerifySignatureRequestValidator from 'App/Validators/Requests/RazorpayVerifySignatureRequestValidator';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import {
  AdditionalInformationResponseType,
  AddressDetailsResponseType,
  CustomerSummaryResponseType,
  EmailDetailsResponseType,
  EmploymentDetailsResponseType,
  IobLenderMasterDataType,
  IobPincodeDataResponseType,
  NameOnCardResponseType,
  NomineeDetailsResponseType,
  PanDetailsResponseType,
  PaymentResponseType,
  PersonalInformationResponseType,
  RazorpayOrderResponseType,
  ReligionResponseType,
  SocialStatusResponseType,
  IOBVkycStatusResponseType,
} from 'Contracts/types/Iob';

export default class IobCustomerController {
  public async storeTermsAndConditionsAcceptance({
    auth,
    request,
  }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return IobCustomerService.storeTermsAndConditionsAcceptance(auth.user as Mobile, appVersion);
  }

  public async getEmail({ auth }: HttpContextContract): Promise<EmailDetailsResponseType> {
    return IobCustomerService.getEmail(auth.user as Mobile);
  }

  @RequestValidator(IobEmailValidationRequestValidator)
  public async storeEmail({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { email } = request.all();
    return IobCustomerService.storeEmail(auth.user as Mobile, {
      email,
    });
  }

  public async getPanDetails({ auth }: HttpContextContract): Promise<PanDetailsResponseType> {
    return IobCustomerService.getPanDetails(auth.user as Mobile);
  }

  @RequestValidator(IobPanValidationRequestValidator)
  public async validateAndStorePanDetails({
    auth,
    request,
  }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { pan, fullName, birthDate } = request.all();
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return IobCustomerService.validateAndStorePanDetails(auth.user as Mobile, appVersion, {
      pan,
      fullName,
      birthDate,
    });
  }

  @RequestValidator(IobAadhaarOtpRequestValidator)
  public async requestAadhaarOtp({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { aadhaar, email } = request.all();
    return IobCustomerService.requestAadhaarOtp(auth.user as Mobile, {
      aadhaar,
      email,
    });
  }

  @RequestValidator(IobAadhaarEkycRequestValidator)
  public async verifyAadhaarOtp({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { otp } = request.all();
    return IobCustomerService.verifyAadhaarOtp(auth.user as Mobile, {
      otp,
    });
  }

  @RequestValidator(IobSelectFdAmountRequestValidator)
  public async selectFdAmount({
    auth,
    request,
  }: HttpContextContract): Promise<{ screen: CustomerScreenEnum; razorpayKeyId?: string }> {
    const { fdAmount, merchantType } = request.all();
    return IobCustomerService.selectFdAmount(auth.user as Mobile, {
      fdAmount,
      merchantType,
    });
  }

  @RequestValidator(IobBankAccountVerificationRequestValidator)
  public async verifyBankAccount({
    auth,
    request,
  }: HttpContextContract): Promise<Partial<{ status: 'SUCCESS' | 'PENDING'; screen: CustomerScreenEnum }>> {
    const { accountHolderName, accountNumber, ifscCode } = request.all();
    return IobCustomerService.verifyBankAccount(auth.user as Mobile, {
      accountHolderName,
      accountNumber,
      ifscCode,
    });
  }

  public async getPersonalInformation({ auth }: HttpContextContract): Promise<PersonalInformationResponseType> {
    return IobCustomerService.getPersonalInformation(auth.user as Mobile);
  }

  @RequestValidator(IobBasicInformationRequestValidator)
  public async storePersonalInformation({
    auth,
    request,
  }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { maritalStatus, spouseName, gender } = request.all();
    return IobCustomerService.storePersonalInformation(auth.user as Mobile, {
      maritalStatus,
      spouseName,
      gender,
    });
  }

  public async getEmploymentDetails({ auth }: HttpContextContract): Promise<EmploymentDetailsResponseType> {
    return IobCustomerService.getEmploymentDetails(auth.user as Mobile);
  }

  @RequestValidator(IobEmploymentDetailsRequestValidator)
  public async storeEmploymentDetails({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { employmentType, monthlySalary, annualIncome } = request.all();
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return IobCustomerService.storeEmploymentDetails(auth.user as Mobile, appVersion, {
      employmentType,
      monthlySalary,
      annualIncome,
    });
  }

  public async getAdditionalInformation({ auth }: HttpContextContract): Promise<AdditionalInformationResponseType> {
    return IobCustomerService.getAdditionalInformation(auth.user as Mobile);
  }

  @RequestValidator(IobAdditionalInformationRequestValidator)
  public async storeAdditionalInformation({
    auth,
    request,
  }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { fatherName, motherName, highestQualification } = request.all();
    return IobCustomerService.storeAdditionalInformation(auth.user as Mobile, {
      fatherName,
      motherName,
      highestQualification,
    });
  }

  public async getReligion({ auth }: HttpContextContract): Promise<ReligionResponseType> {
    return IobCustomerService.getReligion(auth.user as Mobile);
  }

  @RequestValidator(IobSelectReligionRequestValidator)
  public async storeReligion({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { religion } = request.all();
    return IobCustomerService.storeReligion(auth.user as Mobile, {
      religion,
    });
  }

  public async getSocialStatus({ auth }: HttpContextContract): Promise<SocialStatusResponseType> {
    return IobCustomerService.getSocialStatus(auth.user as Mobile);
  }

  @RequestValidator(IobSelectSocialStatusRequestValidator)
  public async storeSocialStatus({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { socialStatus } = request.all();
    return IobCustomerService.storeSocialStatus(auth.user as Mobile, {
      socialStatus,
    });
  }

  public async getAddressDetails({ auth }: HttpContextContract): Promise<AddressDetailsResponseType> {
    return IobCustomerService.getAddressDetails(auth.user as Mobile);
  }

  @RequestValidator(IobAddressDetailsRequestValidator)
  public async storeAddressDetails({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { permanentAddress, communicationAddress } = request.all();
    return IobCustomerService.storeAddressDetails(auth.user as Mobile, {
      permanentAddress,
      communicationAddress,
    });
  }

  @RequestValidator(IobApplicationDetailsRequestValidator)
  public async applicationDetails({
    auth,
    request,
  }: HttpContextContract): Promise<{ status?: boolean; screen?: CustomerScreenEnum; isVkycWebEnabled?: boolean }> {
    const { fatherName, employmentType, monthlySalary, annualIncome } = request.all();
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return IobCustomerService.applicationDetails(auth.user as Mobile, appVersion, {
      fatherName,
      employmentType,
      monthlySalary,
      annualIncome,
    });
  }

  public async getCustomerSummary({ auth }: HttpContextContract): Promise<CustomerSummaryResponseType> {
    return IobCustomerService.getCustomerSummary(auth.user as Mobile);
  }

  public async submitSummary({ auth }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    return IobCustomerService.submitSummary(auth.user as Mobile);
  }

  public async getNomineeDetails({ auth }: HttpContextContract): Promise<NomineeDetailsResponseType> {
    return IobCustomerService.getNomineeDetails(auth.user as Mobile);
  }

  @RequestValidator(IobNomineeDetailsRequestValidator)
  public async storeNomineeDetails({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { nomineeFullName, nomineeBirthDate, relationshipWithNominee, nomineeAddress } = request.all();
    return IobCustomerService.storeNomineeDetails(auth.user as Mobile, {
      nomineeFullName,
      nomineeBirthDate,
      relationshipWithNominee,
      nomineeAddress,
    });
  }

  public async getNameOnCard({ auth }: HttpContextContract): Promise<NameOnCardResponseType> {
    return IobCustomerService.getNameOnCard(auth.user as Mobile);
  }

  @RequestValidator(IobNameOnCardRequestValidator)
  public async storeNameOnCard({ auth, request }: HttpContextContract): Promise<{ screen: CustomerScreenEnum }> {
    const { nameOnCard } = request.all();
    return IobCustomerService.storeNameOnCard(auth.user as Mobile, nameOnCard);
  }

  public async checkScreen({ auth, request }: HttpContextContract): Promise<{
    screen: CustomerScreenEnum;
    errorMessage?: string;
    showEmail?: boolean;
    rejectionMessage?: string;
  }> {
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    const customer = await CustomerService.getCustomer({ mobile: auth.user as Mobile });
    return IobCustomerService.checkScreen(customer, appVersion);
  }

  public async initiateVkyc({ auth }: HttpContextContract): Promise<{ vkycUrl?: string; screen?: CustomerScreenEnum }> {
    return IobCustomerService.initiateVkyc(auth.user as Mobile);
  }

  public async getLenderMasterData({
    request,
  }: HttpContextContract): Promise<IobLenderMasterDataType[] | Record<string, IobLenderMasterDataType[]>> {
    const type = request.input('type') as string | undefined;
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return IobCustomerService.getLenderMasterData(type, appVersion);
  }

  @RequestValidator(IobPincodeMasterRequestValidator)
  public async getPincodeData({ request, response }: HttpContextContract): Promise<IobPincodeDataResponseType | void> {
    const { pincode } = request.all();
    const data = await IobCustomerService.getIobPincodeData(pincode);
    if (!data) {
      return response.notFound({ message: 'Pincode not found' });
    }
    const { city, description, state } = data;
    return { city, description, state };
  }

  public async createRazorpayOrder({ auth }: HttpContextContract): Promise<RazorpayOrderResponseType> {
    return IobCustomerService.createRazorpayOrder(auth.user as Mobile);
  }

  @RequestValidator(RazorpayVerifySignatureRequestValidator)
  public async verifyPayment({ auth, request }: HttpContextContract): Promise<PaymentResponseType> {
    const { orderId, paymentId, signature } = request.all();
    return IobCustomerService.verifyPayment(auth.user as Mobile, { orderId, paymentId, signature });
  }

  public async checkPaymentStatus({ auth }: HttpContextContract): Promise<PaymentResponseType> {
    return IobCustomerService.checkPaymentStatus(auth.user as Mobile);
  }

  public async checkBankVerificationStatus({
    auth,
  }: HttpContextContract): Promise<Partial<{ status: 'SUCCESS' | 'PENDING' | 'FAILED'; screen: CustomerScreenEnum }>> {
    return IobCustomerService.checkBankVerificationStatus(auth.user as Mobile);
  }

  @RequestValidator(IobCreateSessionRequestValidator)
  public async createSession({
    auth,
    request,
  }: HttpContextContract): Promise<{ mPinToken: string; requestToken: string }> {
    const { deviceId } = request.body();
    return IobCustomerService.createSession(auth.user as Mobile, deviceId);
  }

  public async iobCustomerJourneyWebhook({
    request,
  }: HttpContextContract): Promise<{ status: string; message: string; event_id: number; received_at: string }> {
    const webhookResponse = request.all();
    return IobCustomerService.iobCustomerJourneyWebhook(webhookResponse);
  }

  public async getFixedDepositMaster({ auth, request }: HttpContextContract): Promise<Record<string, unknown>> {
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return IobCustomerService.getFixedDepositMaster(auth.user as Mobile, appVersion);
  }

  public async checkVkycStatus({ auth }: HttpContextContract): Promise<IOBVkycStatusResponseType> {
    return IobCustomerService.checkVkycStatus(auth.user as Mobile);
  }
}
