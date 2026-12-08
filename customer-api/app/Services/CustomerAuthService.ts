import { AuthContract } from '@ioc:Adonis/Addons/Auth';
import Env from '@ioc:Adonis/Core/Env';

import NotFoundException from 'App/Exceptions/NotFoundException';
import Utils from 'App/Utils/Utils';
import OtpService from './OtpService';
import { OtpType } from 'Contracts/enums/Otp';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Mobile from 'App/Models/Mobile';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import { RegistrationScreenEnum, RegistrationStatusEnum } from 'Contracts/enums/CustomerRegistration';
import { AuthTokenResponseType } from 'Contracts/types/Auth';
import { CustomerRegistrationScreenMappings } from 'Contracts/constants/CustomerRegistration';
import CustomerRegistrationService from './CustomerRegistrationService';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { CustomerDetailsCaptureTypeEnum, CustomerScreenEnum } from 'Contracts/enums/Customer';
import CustomerSimBindingService from './CustomerSimBindingService';
import Customer from 'App/Models/Customer';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbSpenseSimBindingService from './DcbSpenseSimBindingService';
import { DateTime } from 'luxon';
import CustomerService from './CustomerService';
import BureauReportService from './BureauReportService';
import Event from '@ioc:Adonis/Core/Event';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import IobSimBindingService from './IobSimBindingService';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { TargetEnum } from 'Contracts/enums/ScreenView';

class CustomerAuthService {
  public async login(
    { mobile, otp }: { mobile: number; otp: number },
    auth: AuthContract,
  ): Promise<{ type: string; token: string }> {
    await this.verifyOtp(mobile, otp, OtpType.LOGIN);
    const customerDetail = await Mobile.findBy('mobile', mobile);
    if (!customerDetail) {
      throw new NotFoundException('Customer with given mobile not found.');
    }
    const authUser = await auth.use('api').login(customerDetail, {
      expiresIn: `${Env.get('AUTH_TOKEN_EXPIRY_DAYS')} days`,
    });

    return {
      token: authUser.token,
      type: authUser.type,
    };
  }

  public async requestOtp({ mobile }: { mobile: number }): Promise<{ otp: number | null }> {
    const customerDetail = await Mobile.findBy('mobile', mobile);
    if (!customerDetail) {
      throw new UnProcessableException('customer not found');
    }

    const { otp } = await this.generateOtp(mobile);

    return {
      otp: Utils.canSendOtpInResponse(customerDetail.mobile) ? otp : null,
    };
  }

  private async generateOtp(mobile: number): Promise<{ otp: number }> {
    const otp = await OtpService.new({ mobile }, OtpType.LOGIN);
    return { otp: otp.otp };
  }

  private async verifyOtp(mobile: number, otp: number, type: OtpType): Promise<boolean> {
    const isValidOtp = await OtpService.verify({ mobile }, otp, type);
    if (!isValidOtp) {
      throw new UnProcessableException('Invalid OTP. Please try again or request a new one.');
    }
    return isValidOtp;
  }

  public async getToken(
    hash: string,
    auth: AuthContract,
  ): Promise<Partial<AuthTokenResponseType & { mobile: number }>> {
    const customerRegistration = await CustomerRegistration.query()
      .where({ hash: hash })
      .whereRaw(CustomerRegistrationService.customerRegistrationValidityQuery)
      .first();

    if (!customerRegistration) {
      return { screen: RegistrationScreenEnum.SIM_BINDING_SCREEN };
    }

    if (customerRegistration.status === RegistrationStatusEnum.CUSTOMER_REGISTERED) {
      throw new UnProcessableException('Cannot continue. Customer is already registered.');
    }

    const authUser = await auth.use('customerRegistration').login(customerRegistration, {
      expiresIn: `${Env.get('REGISTRATION_AUTH_TOKEN_EXPIRY_DAYS')} days`,
    });
    return {
      token: authUser.token,
      type: authUser.type,
      mobile: customerRegistration.mobile,
      screen: CustomerRegistrationScreenMappings[customerRegistration.status],
    };
  }

  private async checkSbmCustomerScreen(
    sbmCustomerDetail: SbmCustomerDetail,
    simBindingSignature: string,
  ): Promise<{ screen: string | null }> {
    if (!sbmCustomerDetail || !sbmCustomerDetail.cardIssued || !sbmCustomerDetail.simBindingInitiated) {
      return { screen: RegistrationScreenEnum.CUSTOMER_DASHBOARD };
    }
    if (!sbmCustomerDetail.simBindingCompleted) {
      return { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN };
    }
    const simBindingRequired = await CustomerSimBindingService.checkIfSimBindingRequired(
      sbmCustomerDetail,
      simBindingSignature,
    );
    if (simBindingRequired) {
      return { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN };
    }
    if (sbmCustomerDetail.mpinLocked) {
      const unlockTime = sbmCustomerDetail.mpinLockedAt.plus({ hours: 24 });
      const currentTime = DateTime.now();

      if (unlockTime < currentTime) {
        await SbmCustomerDetail.validateUpdate(sbmCustomerDetail.id, { mpinLocked: false });
      }
    }
    await sbmCustomerDetail.refresh();
    if (sbmCustomerDetail.mpinLocked) {
      return { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN };
    }

    if (!sbmCustomerDetail.mpinSetup) {
      return { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN };
    }
    if (sbmCustomerDetail.isMpinValidated) {
      await SbmCustomerDetail.validateUpdate(sbmCustomerDetail.id, { isMpinValidated: false });
    }

    return { screen: CustomerScreenEnum.MPIN_SCREEN };
  }

  private async checkDcbCustomerScreen(
    dcbCustomerDetail: DcbCustomerDetail,
    simBindingSignature: string,
  ): Promise<{ screen: string | null }> {
    if (!dcbCustomerDetail || !dcbCustomerDetail.cardIssued || !dcbCustomerDetail.simBindingInitiated) {
      return { screen: RegistrationScreenEnum.CUSTOMER_DASHBOARD };
    }
    if (!dcbCustomerDetail.simBindingCompleted) {
      return { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN };
    }
    const simBindingRequired = await DcbSpenseSimBindingService.checkIfSimBindingRequired(
      dcbCustomerDetail,
      simBindingSignature,
    );
    if (simBindingRequired) {
      return { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN };
    }
    if (dcbCustomerDetail.mpinLocked) {
      const unlockTime = dcbCustomerDetail.mpinLockedAt.plus({ hours: 24 });
      const currentTime = DateTime.now();

      if (unlockTime < currentTime) {
        await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, { mpinLocked: false });
      }
    }
    await dcbCustomerDetail.refresh();
    if (dcbCustomerDetail.mpinLocked) {
      return { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN };
    }

    if (!dcbCustomerDetail.mpinSetup) {
      return { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN };
    }
    if (dcbCustomerDetail.isMpinValidated) {
      await DcbCustomerDetail.validateUpdate(dcbCustomerDetail.id, { isMpinValidated: false });
    }

    return { screen: CustomerScreenEnum.MPIN_SCREEN };
  }

  private async checkIobCustomerScreen(
    iobCustomerDetail: IobCustomerDetail,
    simBindingSignature: string,
  ): Promise<{ screen: string | null }> {
    if (!iobCustomerDetail || !iobCustomerDetail.cardIssued || !iobCustomerDetail.simBindingInitiated) {
      return { screen: RegistrationScreenEnum.CUSTOMER_DASHBOARD };
    }
    if (!iobCustomerDetail.simBindingCompleted) {
      return { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN };
    }
    const simBindingRequired = await IobSimBindingService.checkIfSimBindingRequired(
      iobCustomerDetail,
      simBindingSignature,
    );
    if (simBindingRequired) {
      return { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN };
    }
    if (iobCustomerDetail.mpinLocked) {
      const unlockTime = iobCustomerDetail.mpinLockedAt.plus({ hours: 24 });
      const currentTime = DateTime.now();

      if (unlockTime < currentTime) {
        await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, { mpinLocked: false });

        try {
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, { mpinLocked: false });
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_AUTH_MPIN_UNLOCK,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: iobCustomerDetail.customerId },
          });
        }
      }
    }
    await iobCustomerDetail.refresh();
    if (iobCustomerDetail.mpinLocked) {
      return { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN };
    }

    if (!iobCustomerDetail.mpinSetup) {
      return { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN };
    }
    if (iobCustomerDetail.isMpinValidated) {
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, { isMpinValidated: false });

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomerDetail.id, { isMpinValidated: false });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_AUTH_MPIN_RESET,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomerDetail.customerId },
        });
      }
    }

    return { screen: CustomerScreenEnum.MPIN_SCREEN };
  }

  public async getRedirectionScreen(
    user: Mobile,
    simBindingSignature: string,
  ): Promise<{
    screen: string | null;
    nextScreen?: CustomerScreenEnum;
    nextScreenTarget?: TargetEnum;
    customerDetailsCaptureType?: CustomerDetailsCaptureTypeEnum | null;
  }> {
    const customer = await Customer.findOneBy({ id: user.customerId });
    if (customer && !customer.fullName) {
      return {
        screen: RegistrationScreenEnum.ONBOARDING_NAME_SCREEN,
        customerDetailsCaptureType: customer.meta?.customerDetailsCaptureType,
      };
    }

    if (!customer?.meta?.isBureauPullSuccessful && customer?.meta?.bureauFetchInitiatedAt) {
      const isBureauFetchWaitingPeriodCompleted = await CustomerService.doesBureauFetchWaitingPeriodCompleted(customer);
      if (isBureauFetchWaitingPeriodCompleted) {
        const meta = customer?.meta || {};
        if (meta.isEligibleForSbmNovio === undefined) {
          await Customer.updateOneBy(
            { id: customer?.id },
            { meta: { ...customer?.meta, isEligibleForSbmNovio: true } },
          );
        }
        const discoveryScreenSelectedLender =
          await CustomerRegistrationService.getAndClearDiscoveryScreenSelectedLender(user.mobile);
        const lenderScreen = await CustomerRegistrationService.getDiscoveryLenderRedirectionScreen(
          customer,
          discoveryScreenSelectedLender,
        );

        return {
          screen: RegistrationScreenEnum.CUSTOMER_DASHBOARD,
          ...(lenderScreen && {
            nextScreen: lenderScreen,
            nextScreenTarget: TargetEnum.INAPP,
          }),
        };
      }
      return { screen: RegistrationScreenEnum.REGISTRATION_CONGRATULATIONS_SCREEN };
    }

    if (customer) {
      const shouldRefreshBureauReport = await BureauReportService.shouldRefreshBureauReport(customer.id);
      if (shouldRefreshBureauReport) {
        Event.emit('customer:fetch_bureau_report', {
          customerId: customer.id,
          isRefresh: true,
        });
      }
    }

    const [sbmCustomerDetail, dcbCustomerDetail, iobCustomerDetail] = await Promise.all([
      SbmCustomerDetail.findOneBy({ customerId: user.customerId }),
      DcbCustomerDetail.findOneBy({ customerId: user.customerId }),
      IobCustomerDetail.findOneBy({ customerId: user.customerId }),
    ]);

    const discoveryScreenSelectedLender = await CustomerRegistrationService.getAndClearDiscoveryScreenSelectedLender(
      user.mobile,
    );

    if (sbmCustomerDetail?.cardIssued) {
      const customerSbmSummary = await CustomerSbmSummary.findOneBy({ customerId: user.customerId });
      if (customerSbmSummary && !customerSbmSummary.cardClosed) {
        return this.checkSbmCustomerScreen(sbmCustomerDetail, simBindingSignature);
      }
    }

    if (dcbCustomerDetail?.cardIssued) {
      const customerDcbSummary = await CustomerDcbSummary.findOneBy({ customerId: user.customerId });
      if (customerDcbSummary && !customerDcbSummary.cardClosed) {
        return this.checkDcbCustomerScreen(dcbCustomerDetail, simBindingSignature);
      }
    }

    if (iobCustomerDetail?.cardIssued && !iobCustomerDetail.cardClosed) {
      return this.checkIobCustomerScreen(iobCustomerDetail, simBindingSignature);
    }

    if (customer && discoveryScreenSelectedLender) {
      const lenderScreen = await CustomerRegistrationService.getDiscoveryLenderRedirectionScreen(
        customer,
        discoveryScreenSelectedLender,
      );
      if (lenderScreen) {
        return {
          screen: RegistrationScreenEnum.CUSTOMER_DASHBOARD,
          nextScreen: lenderScreen,
          nextScreenTarget: TargetEnum.INAPP,
        };
      }
    }

    return { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD };
  }
}

export default new CustomerAuthService();
