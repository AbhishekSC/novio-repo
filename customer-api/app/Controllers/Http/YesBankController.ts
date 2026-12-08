import { ActivateCreditCardResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/ActivateCreditCard';
import { FetchCreditCardControlsResponseDataTypes } from 'App/Libraries/Lenders/YBL/CreditCard/FetchCardControls';
import { FetchCreditCardAccountDetailsResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/FetchCreditCardAccountDetails';
import { FetchCreditCardDetailsResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/FetchCreditCardDetails';
import { FetchCreditCardTransactionsResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/FetchCreditCardTransactionDetails';
import { FetchMaskedCreditCardResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/FetchMaskCreditCard';
import { FetchSetPinRefNumberResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/FetchSetPinRefNumber';
import { FetchShortCreditCardInfoResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/FetchShortCreditCardInfo';
import { GenerateCreditCardPinResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/GenerateCreditCardPin';
import { SetCreditCardControlsResponseDataType } from 'App/Libraries/Lenders/YBL/CreditCard/SetCreditCardControls';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Mobile from 'App/Models/Mobile';
import YesBankCustomerService, {
  CreateYesBankLeadResponseType,
  CreditCardControls,
  CustomerAccountDetails,
  CustomerDetailsType,
} from 'App/Services/YesBankCustomerService';
import RequestValidator from 'App/Decorators/RequestValidator';
import FetchYesBankCreditCardShortInformationRequestValidator from 'App/Validators/Requests/FetchYesBankCreditCardShortInformationRequestValidator';
import ActivateYesBankCreditCardRequestValidator from 'App/Validators/Requests/ActivateYesBankCreditCardRequestValidator';
import FetchYesBankCreditCardTransactionDetailsRequestValidator from 'App/Validators/Requests/FetchYesBankCreditCardTransactionDetailsRequestValidator';
import FetchYesBankCreditCardControlsRequestValidator from 'App/Validators/Requests/FetchYesBankCreditCardControlsRequestValidator';
import FetchYesBankCreditCardDetailsRequestValidator from 'App/Validators/Requests/FetchYesBankCreditCardDetailsRequestValidator';
import FetchYesBankSetPinRefNumberRequestValidator from 'App/Validators/Requests/FetchYesBankSetPinRefNumberRequestValidator';
import GenerateYesBankCreditCardPinRequestValidator from 'App/Validators/Requests/GenerateYesBankCreditCardPinRequestValidator';
import SetYesBankCreditCardControlsRequestValidator from 'App/Validators/Requests/SetYesBankCreditCardControlsRequestValidator';
import { BannerResponseType } from 'App/Services/OfferBannerService';
import YesBankCreditCard1FARequestValidator from 'App/Validators/Requests/YesBankCreditCard1FARequestValidator';
import YesBankTransactionCategoryMapping from 'App/Models/YesBankTransactionCategoryMapping';
import CreateYesBankLeadRequestValidator from 'App/Validators/Requests/CreateYesBankLeadRequestValidator';
import { RequestHeaderEnum } from 'Contracts/enums/Core';
import CreateYesBankLeadV2RequestValidator from 'App/Validators/Requests/CreateYesBankLeadV2RequestValidator';
import { YesBankCardTypeEnum } from 'Contracts/enums/CustomerCreditCard';
import { StatusResponseType } from 'Contracts/types/SimBinding';
import StoreYesBankRupayArnRequestValidator from 'App/Validators/Requests/StoreYesBankRupayArnRequestValidator';

export default class YesBankController {
  @RequestValidator(YesBankCreditCard1FARequestValidator)
  public async fetchMaskCreditCardNumber({
    auth,
    request,
  }: HttpContextContract): Promise<Partial<FetchMaskedCreditCardResponseDataType> | void> {
    const { partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;
    return YesBankCustomerService.fetchMaskCreditCardNumber(
      auth.user as Mobile,
      userVerificationToken,
      partnerReferenceNumber,
      cardType as YesBankCardTypeEnum,
    );
  }

  @RequestValidator(YesBankCreditCard1FARequestValidator)
  public async fetchCreditCardAccountDetails({
    auth,
    request,
  }: HttpContextContract): Promise<Partial<FetchCreditCardAccountDetailsResponseDataType> | void> {
    const { partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;
    return YesBankCustomerService.fetchCreditCardAccountDetails(
      auth.user as Mobile,
      userVerificationToken,
      partnerReferenceNumber,
      cardType as YesBankCardTypeEnum,
    );
  }

  @RequestValidator(FetchYesBankCreditCardShortInformationRequestValidator)
  public async fetchShortCreditCardInformation({
    auth,
    request,
  }: HttpContextContract): Promise<Partial<FetchShortCreditCardInfoResponseDataType> | void> {
    const { lastFourDigits, partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;
    return YesBankCustomerService.fetchShortCreditCardInformation(
      auth.user as Mobile,
      lastFourDigits,
      userVerificationToken,
      partnerReferenceNumber,
      cardType as YesBankCardTypeEnum,
    );
  }

  @RequestValidator(ActivateYesBankCreditCardRequestValidator)
  public async activateCreditCard({
    auth,
    request,
  }: HttpContextContract): Promise<Partial<ActivateCreditCardResponseDataType> | void> {
    const { lastFourDigits, partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;
    return YesBankCustomerService.activateCreditCard(auth.user as Mobile, {
      lastFourDigits,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    });
  }

  @RequestValidator(FetchYesBankCreditCardTransactionDetailsRequestValidator)
  public async fetchCreditCardTransactionDetails({
    auth,
    request,
  }: HttpContextContract): Promise<Partial<FetchCreditCardTransactionsResponseDataType> | void> {
    const { txnStartDate, txnEndDate, startSequenceNumber, partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;
    return YesBankCustomerService.fetchCreditCardTransactionDetails(auth.user as Mobile, {
      txnStartDate,
      txnEndDate,
      startSequenceNumber,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    });
  }

  @RequestValidator(FetchYesBankCreditCardControlsRequestValidator)
  public async fetchCreditCardControls({
    auth,
    request,
  }: HttpContextContract): Promise<FetchCreditCardControlsResponseDataTypes> {
    const { lastFourDigits, partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;
    return YesBankCustomerService.fetchCreditCardControls(
      auth.user as Mobile,
      lastFourDigits,
      userVerificationToken,
      partnerReferenceNumber,
      cardType as YesBankCardTypeEnum,
    );
  }

  @RequestValidator(FetchYesBankCreditCardDetailsRequestValidator)
  public async fetchCreditCardDetails({
    auth,
    request,
  }: HttpContextContract): Promise<FetchCreditCardDetailsResponseDataType> {
    const { lastFourDigits, mode2Fa, value2Fa, partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;

    return YesBankCustomerService.fetchCreditCardDetails(auth.user as Mobile, {
      lastFourDigits,
      mode2Fa,
      value2Fa,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    });
  }

  @RequestValidator(FetchYesBankSetPinRefNumberRequestValidator)
  public async fetchSetPinRefNumber({
    auth,
    request,
  }: HttpContextContract): Promise<FetchSetPinRefNumberResponseDataType> {
    const { lastFourDigits, partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;

    return YesBankCustomerService.fetchSetPinRefNumber(
      auth.user as Mobile,
      lastFourDigits,
      userVerificationToken,
      partnerReferenceNumber,
      cardType as YesBankCardTypeEnum,
    );
  }

  @RequestValidator(GenerateYesBankCreditCardPinRequestValidator)
  public async generateCreditCardPin({
    auth,
    request,
  }: HttpContextContract): Promise<GenerateCreditCardPinResponseDataType> {
    const { lastFourDigits, mode2Fa, value2Fa, partnerReferenceNumber, cardType } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;

    return YesBankCustomerService.generateCreditCardPin(auth.user as Mobile, {
      lastFourDigits,
      mode2Fa,
      value2Fa,
      userVerificationToken,
      partnerReferenceNumber,
      cardType,
    });
  }

  @RequestValidator(SetYesBankCreditCardControlsRequestValidator)
  public async setCreditCardControls({
    auth,
    request,
  }: HttpContextContract): Promise<SetCreditCardControlsResponseDataType> {
    const { cardType, ...creditCardControls } = request.all();
    const userVerificationToken = request.header('x-user-verification-token') as string;

    return YesBankCustomerService.setCreditCardControls(
      auth.user as Mobile,
      creditCardControls as CreditCardControls,
      userVerificationToken,
      cardType as YesBankCardTypeEnum,
    );
  }

  public async getYesBankBanners({
    auth,
  }: HttpContextContract): Promise<{ headerBanners: BannerResponseType[]; footerBanners: BannerResponseType[] }> {
    return YesBankCustomerService.getYesBankBanners(auth.user as Mobile);
  }

  public async getRedeemRewardUrl({ request }: HttpContextContract): Promise<{ redirectUrl: string }> {
    const { action } = request.all();
    return YesBankCustomerService.getRedeemRewardUrl(action);
  }

  public async getCustomerAccountDetails({ request }: HttpContextContract): Promise<CustomerAccountDetails> {
    const { mobile, cardType } = request.all();
    return YesBankCustomerService.getCustomerAccountDetails(mobile, cardType);
  }

  public async transactionCategories(): Promise<YesBankTransactionCategoryMapping[]> {
    return YesBankCustomerService.transactionCategories();
  }

  @RequestValidator(CreateYesBankLeadRequestValidator)
  public async createYesBankLead({
    request,
    auth,
  }: HttpContextContract): Promise<CreateYesBankLeadResponseType | null> {
    const { termsAndCondition, netMonthlySalary, pincode, pan, employmentType, annualIncome } = request.all();
    const appVersion = (request.header(RequestHeaderEnum.X_APP_VERSION) as string) || '';
    return YesBankCustomerService.createYesBankLead(auth.user as Mobile, {
      termsAndCondition,
      netMonthlySalary,
      pincode,
      pan,
      employmentType,
      annualIncome,
      appVersion,
    });
  }

  public async getCustomerDetails({ auth }: HttpContextContract): Promise<CustomerDetailsType> {
    return YesBankCustomerService.getCustomerDetails(auth.user as Mobile);
  }

  @RequestValidator(CreateYesBankLeadV2RequestValidator)
  public async createYesBankLeadV2({
    request,
    auth,
  }: HttpContextContract): Promise<CreateYesBankLeadResponseType | null> {
    const { termsAndCondition, pan, fullName, birthDate, employmentType, netMonthlySalary, annualIncome, pincode } =
      request.all();

    return YesBankCustomerService.createYesBankLeadV2(auth.user as Mobile, {
      termsAndCondition,
      pan,
      fullName,
      birthDate,
      employmentType,
      netMonthlySalary,
      annualIncome,
      pincode,
    });
  }

  @RequestValidator(StoreYesBankRupayArnRequestValidator)
  public async storeRupayArn({ request }: HttpContextContract): Promise<StatusResponseType> {
    const { credilioLeadId, arn } = request.all();
    return YesBankCustomerService.storeRupayArn({ credilioLeadId, arn });
  }
}
