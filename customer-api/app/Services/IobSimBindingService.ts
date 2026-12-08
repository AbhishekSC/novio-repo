import path from 'path';
import fs from 'fs';
import Application from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';
import crypto from 'crypto';
import Event from '@ioc:Adonis/Core/Event';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import Utils from 'App/Utils/Utils';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import {
  BindResponseType,
  InitiateResponseType,
  SimBindingDeviceInfo,
  StatusResponseType,
} from 'Contracts/types/SimBinding';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';
import { DateTime } from 'luxon';
import CustomerService from './CustomerService';
import Mobile from 'App/Models/Mobile';
import CustomerDevice from 'App/Models/CustomerDevice';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { AppPlatform } from 'Contracts/enums/Core';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Customer from 'App/Models/Customer';
import { OfferBannerTargetEnum } from 'Contracts/enums/Banner';

class IobSimBindingService {
  private get certificatesFolderPath(): string {
    return path.join(Application.appRoot, 'certificates');
  }

  private get publicKeyFilePath(): string {
    return path.join(this.certificatesFolderPath, 'novio_binding_public.txt');
  }

  private get privateKeyFilePath(): string {
    return path.join(this.certificatesFolderPath, 'novio_binding_private.txt');
  }

  public get publicKey(): string {
    return fs.readFileSync(this.publicKeyFilePath, 'utf-8');
  }

  private get privateKey(): string {
    return fs.readFileSync(this.privateKeyFilePath, 'utf-8');
  }

  public async getIobCustomer(customerId: number): Promise<IobCustomerDetail> {
    const iobCustomerDetails = await IobCustomerDetail.findOneBy({ customerId });
    if (!iobCustomerDetails) {
      throw new UnProcessableException('You are not registered for IOB Card');
    }

    return iobCustomerDetails;
  }

  public async getCustomerCode(iobCustomer: IobCustomerDetail): Promise<string> {
    const customer = await Customer.findOneBy({ id: iobCustomer.customerId });
    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    return customer?.code;
  }

  public virtualMobileNumber(): string {
    const provider = Env.get('SIM_BINDING_SMS_PROVIDER');
    if (provider === SimBindingServiceProviderEnum.KALEYRA) {
      return Env.get('KALEYRA_VIRTUAL_MOBILE_NUMBER');
    }
    throw new UnProcessableException('Unknown Sms Provider. Cannot get VMN at the moment');
  }

  private generateSimBindingSmsHash(data: SimBindingDeviceInfo & { mobile: string | number }): string {
    const dataToEncrypt = JSON.stringify(Object.assign({}, data, { encryptionTime: DateTime.now().toISO() }));
    const key = Env.get('SIM_BINDING_ENCRYPTION_KEY');
    if (!key) {
      throw new UnProcessableException('Sim Binding Encryption key missing');
    }
    const cipher = crypto.createCipheriv('AES-128-ECB', key, null);
    const encryptedOutput = Buffer.concat([cipher.update(dataToEncrypt), cipher.final()]).toString('base64');
    return crypto.createHash('sha256').update(encryptedOutput).digest('hex');
  }

  public async decryptSimBindingSignature(encryptedData: string): Promise<{ deviceInfo: SimBindingDeviceInfo }> {
    const key = this.privateKey;
    const passphrase = Env.get('SIM_BINDING_SIGNATURE_PASSPHRASE');

    const decryptedString = crypto
      .privateDecrypt(
        {
          key,
          padding: crypto.constants.RSA_PKCS1_PADDING,
          passphrase,
        },
        Buffer.from(encryptedData, 'base64'),
      )
      .toString('utf-8');

    return JSON.parse(decryptedString);
  }

  public async checkIfSimBindingRequired(
    iobCustomerDetail: IobCustomerDetail,
    simBindingSignature: string,
  ): Promise<boolean> {
    if (!iobCustomerDetail.cardIssued || !iobCustomerDetail.simBindingInitiated) {
      return false;
    }

    if (!iobCustomerDetail.simBindingCompleted) {
      return true;
    }

    return this.verifySimBindingDetailIsInvalid(iobCustomerDetail, simBindingSignature);
  }

  public async verifySimBindingDetailIsInvalid(
    iobCustomerDetail: IobCustomerDetail,
    simBindingSignature: string,
  ): Promise<boolean> {
    if (
      !iobCustomerDetail.simBindingInfo ||
      Utils.isEmptyObject(iobCustomerDetail.simBindingInfo) ||
      !iobCustomerDetail.simBindingInfo.deviceId ||
      !iobCustomerDetail.simBindingInfo.simIdentifier ||
      !simBindingSignature
    ) {
      return true;
    }

    try {
      const decryptedData = await this.decryptSimBindingSignature(simBindingSignature);
      let status = false;
      if (
        decryptedData.deviceInfo?.deviceId !== iobCustomerDetail.simBindingInfo.deviceId ||
        decryptedData.deviceInfo?.simIdentifier !== iobCustomerDetail.simBindingInfo.simIdentifier
      ) {
        status = true;
      }
      return status;
    } catch (err) {
      return true;
    }
  }

  public async initiate(customerId: number): Promise<InitiateResponseType> {
    try {
      const iobCustomer = await this.getIobCustomer(customerId);
      if (!iobCustomer.cardIssued) {
        return {
          success: false,
          message: 'Cannot continue with sim binding before card is issued.',
          action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
        };
      }

      const simBindingInitiatedCount = !iobCustomer.simBindingInitiatedCount
        ? 1
        : ++iobCustomer.simBindingInitiatedCount;

      await IobCustomerDetail.validateUpdate(iobCustomer.id, {
        simBindingInitiated: true,
        simBindingCompleted: false,
        mpinSetup: false,
        isMpinValidated: false,
        mpinLocked: false,
        simBindingStatus: SimBindingStatusEnum.INITIATED,
        simBindingHash: null,
        simBindingBindCreatedAt: null,
        simBindingHashCreatedAt: null,
        simBindingInitiatedCount,
      });

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomer.id, {
          simBindingInitiated: true,
          simBindingCompleted: false,
          mpinSetup: false,
          isMpinValidated: false,
          mpinLocked: false,
          simBindingStatus: SimBindingStatusEnum.INITIATED,
          simBindingHash: null,
          simBindingBindCreatedAt: null,
          simBindingHashCreatedAt: null,
          simBindingInitiatedCount,
        });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_SIM_BIND_INITIATE,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomer.customerId },
        });
      }

      Event.emit('mixpanel:iob_sim_binding_tracking', {
        customerId: iobCustomer.customerId,
        step: MixPanelEventsEnum.IOB_SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.IOB_SIM_BINDING_INITIATED,
      });

      const maskedMobile = Utils.maskMobileForSimBinding(iobCustomer.mobile);

      return {
        success: true,
        maskedMobile,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN },
        key: this.publicKey,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Something went wrong',
        action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
      };
    }
  }

  public async bind(customerId: number, deviceInfo: SimBindingDeviceInfo): Promise<BindResponseType> {
    try {
      const iobCustomer = await this.getIobCustomer(customerId);

      if (!iobCustomer.simBindingInitiated) {
        return {
          success: false,
          message: 'Sim binding process not initiated',
          action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
        };
      }

      const virtualMobileNumber = this.virtualMobileNumber();

      if (
        iobCustomer.simBindingHash &&
        iobCustomer.simBindingHashCreatedAt &&
        Math.abs(DateTime.now().diff(iobCustomer.simBindingHashCreatedAt, 'minutes').minutes) <= 3
      ) {
        if (deviceInfo.deviceId !== iobCustomer.simBindingInfo.deviceId) {
          return {
            success: false,
            message: 'Please retry after a couple of minutes',
          };
        } else {
          await IobCustomerDetail.validateUpdate(iobCustomer.id, {
            simBindingBindCreatedAt: DateTime.now(),
          });

          try {
            await IobCustomerDetailsNovio.validateUpdate(iobCustomer.id, {
              simBindingBindCreatedAt: DateTime.now(),
            });
          } catch (error) {
            MonitoringService.logMetric({
              code: MonitoringCode.IOB_NOVIO_SYNC_SIM_BIND_RENEW,
              status: 'error',
              error: { message: error instanceof Error ? error.message : String(error) },
              attributes: { customerId: iobCustomer.customerId },
            });
          }

          return {
            success: true,
            hash: iobCustomer.simBindingHash,
            providerNumber: Number(virtualMobileNumber),
          };
        }
      }

      const customerDevice = await CustomerDevice.findOneBy({ customerId });
      if (!customerDevice) {
        throw new UnProcessableException('Customer device info not found');
      }

      const simBindingHash = `IOB${this.generateSimBindingSmsHash({ ...deviceInfo, mobile: iobCustomer.mobile })}`;

      Event.emit('mixpanel:iob_sim_binding_tracking', {
        customerId,
        step: MixPanelEventsEnum.IOB_SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.IOB_SIM_BINDING_BIND,
        iobSimBinding: {
          deviceId: deviceInfo.deviceId,
          simIdentifier: deviceInfo.simIdentifier,
          hash: simBindingHash,
          vmn: virtualMobileNumber,
        },
      });

      await IobCustomerDetail.validateUpdate(iobCustomer.id, {
        simBindingStatus: SimBindingStatusEnum.HASH_CREATED,
        simBindingInfo: deviceInfo,
        simBindingHash,
        simBindingCompleted: false,
        simBindingHashCreatedAt: DateTime.now(),
        simBindingBindCreatedAt: DateTime.now(),
      });

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomer.id, {
          simBindingStatus: SimBindingStatusEnum.HASH_CREATED,
          simBindingInfo: deviceInfo,
          simBindingHash,
          simBindingCompleted: false,
          simBindingHashCreatedAt: DateTime.now(),
          simBindingBindCreatedAt: DateTime.now(),
        });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_SIM_BIND_HASH_CREATED,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomer.customerId },
        });
      }

      return {
        success: true,
        hash: simBindingHash,
        providerNumber: Number(virtualMobileNumber),
      };
    } catch (error) {
      return {
        success: false,
        message: 'Something went wrong',
      };
    }
  }

  public async status(customerId: number): Promise<StatusResponseType> {
    try {
      const iobCustomer = await this.getIobCustomer(customerId);

      if (iobCustomer.simBindingStatus === SimBindingStatusEnum.COMPLETED && iobCustomer.simBindingCompleted) {
        return {
          success: true,
          error: false,
          action: {
            screen: CustomerScreenEnum.MPIN_SETUP_SCREEN,
          },
        };
      }

      if (iobCustomer.simBindingStatus === SimBindingStatusEnum.FAILED) {
        return {
          success: false,
          error: true,
          message:
            'Please try again. Ensure you have a stable network connection and sufficient balance to send an SMS.',
        };
      }

      if (iobCustomer.simBindingStatus === SimBindingStatusEnum.MOBILE_MISMATCH) {
        return {
          success: false,
          error: true,
          message: "Number doesn't match. Retry with correct SIM.",
        };
      }

      if (
        iobCustomer.simBindingInitiated &&
        !iobCustomer.simBindingCompleted &&
        iobCustomer.simBindingBindCreatedAt &&
        Math.abs(DateTime.now().diff(iobCustomer.simBindingBindCreatedAt, 'minutes').minutes) <= 1
      ) {
        return {
          success: false,
          error: false,
        };
      }

      if (
        iobCustomer.simBindingBindCreatedAt &&
        Math.abs(DateTime.now().diff(iobCustomer.simBindingBindCreatedAt, 'minutes').minutes) >= 1
      ) {
        return {
          success: false,
          error: true,
          message:
            'Please try again. Ensure you have a stable network connection and sufficient balance to send an SMS.',
        };
      }

      return {
        success: false,
        error: true,
        message: 'Some error caused in verifying sim binding, please try again in some time',
      };
    } catch (error) {
      return {
        success: false,
        error: true,
        message: 'Something went wrong',
      };
    }
  }

  public async setupMpin(
    authUser: Mobile,
    simBindingSignature: string,
  ): Promise<{ success: boolean; message?: string; action: { screen: CustomerScreenEnum } }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const iobCustomer = await this.getIobCustomer(customer.id);

    const simBindingRequired = await this.checkIfSimBindingRequired(iobCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        success: false,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN },
      };
    }

    if (iobCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    if (!iobCustomer.simBindingCompleted || !iobCustomer.simBindingInfo) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN },
      };
    }

    await IobCustomerDetail.updateOneBy({ customerId: customer.id }, { mpinSetup: true });

    try {
      await IobCustomerDetailsNovio.updateOneBy({ customerId: customer.id }, { mpinSetup: true });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_MPIN_SETUP,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: customer.id },
      });
    }

    return {
      success: true,
      action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
    };
  }

  public async validateMpin(
    authUser: Mobile,
    { simBindingSignature, isMpinCorrect }: { simBindingSignature: string; isMpinCorrect: boolean },
  ): Promise<{
    success: boolean;
    action: { screen: CustomerScreenEnum };
    message?: string;
    retriesLeft?: number;
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const iobCustomer = await this.getIobCustomer(customer.id);

    const simBindingRequired = await this.checkIfSimBindingRequired(iobCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN },
      };
    }

    if (!iobCustomer.mpinSetup) {
      return {
        success: false,
        message: 'Cannot continue, M-pin not setup',
        action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN },
      };
    }

    if (iobCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    if (isMpinCorrect) {
      await IobCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount: 0, mpinLastRetryAt: null, isMpinValidated: true },
      );

      try {
        await IobCustomerDetailsNovio.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 0, mpinLastRetryAt: null, isMpinValidated: true },
        );
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_MPIN_VALIDATE_SUCCESS,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: customer.id },
        });
      }

      return {
        success: true,
        action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
      };
    }

    if (!iobCustomer.mpinLastRetryAt) {
      await IobCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
      );

      try {
        await IobCustomerDetailsNovio.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
        );
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_MPIN_RETRY_FIRST,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: customer.id },
        });
      }

      return {
        success: false,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
        retriesLeft: 4,
      };
    }

    if (iobCustomer.mpinLastRetryAt && iobCustomer.mpinRetryCount > 0) {
      const today = DateTime.now().startOf('day');
      const lastRetryDate = DateTime.fromMillis(iobCustomer.mpinLastRetryAt.valueOf()).startOf('day');
      if (!today.equals(lastRetryDate)) {
        await IobCustomerDetail.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
        );

        try {
          await IobCustomerDetailsNovio.updateOneBy(
            { customerId: customer.id },
            { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
          );
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_MPIN_RETRY_NEW_DAY,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: customer.id },
          });
        }

        return {
          success: false,
          action: { screen: CustomerScreenEnum.MPIN_SCREEN },
          retriesLeft: 4,
        };
      }

      if (iobCustomer.mpinRetryCount === 4) {
        await IobCustomerDetail.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 0, mpinLastRetryAt: null, mpinLocked: true, mpinLockedAt: DateTime.now() },
        );

        try {
          await IobCustomerDetailsNovio.updateOneBy(
            { customerId: customer.id },
            { mpinRetryCount: 0, mpinLastRetryAt: null, mpinLocked: true, mpinLockedAt: DateTime.now() },
          );
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_MPIN_LOCK,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: customer.id },
          });
        }

        return {
          success: false,
          action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
        };
      }

      const mpinRetryCount = iobCustomer.mpinRetryCount + 1;
      const totalRetryCount = 5;
      await IobCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount, mpinLastRetryAt: DateTime.now() },
      );

      try {
        await IobCustomerDetailsNovio.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount, mpinLastRetryAt: DateTime.now() },
        );
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_MPIN_RETRY_INCREMENT,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: customer.id },
        });
      }

      return {
        success: false,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
        retriesLeft: totalRetryCount - mpinRetryCount,
      };
    }

    throw new UnProcessableException('Something went wrong. Try again');
  }

  public async registerBiometric(
    authUser: Mobile,
  ): Promise<{ success: boolean; message?: string; action?: { screen: CustomerScreenEnum } }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const iobCustomer = await this.getIobCustomer(customer.id);

    if (!iobCustomer.simBindingCompleted || !iobCustomer.simBindingInfo) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN },
      };
    }

    if (!iobCustomer.mpinSetup) {
      return {
        success: false,
        message: 'Cannot continue, M-pin not setup',
        action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN },
      };
    }

    if (iobCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    const updateCustomerDetail = await IobCustomerDetail.updateOneBy(
      { customerId: customer.id },
      { biometricEnabled: true },
    );
    if (!updateCustomerDetail) {
      return {
        success: false,
        message: 'Something went wrong. Please try again',
        action: { screen: CustomerScreenEnum.BIOMETRIC_SETUP_SCREEN },
      };
    }

    try {
      await IobCustomerDetailsNovio.updateOneBy({ customerId: customer.id }, { biometricEnabled: true });
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.IOB_NOVIO_SYNC_BIOMETRIC_REGISTER,
        status: 'error',
        error: { message: error instanceof Error ? error.message : String(error) },
        attributes: { customerId: customer.id },
      });
    }

    return { success: true };
  }

  public async resetMpin(
    authUser: Mobile,
  ): Promise<{ success: boolean; action: { screen: CustomerScreenEnum }; retriesLeft?: number }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const iobCustomer = await this.getIobCustomer(customer.id);
    const [initiate, deviceInformation] = await Promise.all([
      this.initiate(customer.id),
      CustomerDevice.findOneBy({ customerId: customer.id }),
    ]);

    if (iobCustomer.email && deviceInformation) {
      const { deviceInfo } = deviceInformation;
      const deviceDetail = [deviceInformation.platform, deviceInfo.model, deviceInfo.osVersion];
      if (deviceInformation.platform === AppPlatform.ANDROID) {
        deviceDetail.splice(1, 0, deviceInfo.brand);
      }
      const emailOptions: EmailQueueOptions = {
        template: EmailTemplateEnum.IOB_MPIN_CHANGE_ATTEMPT,
        email: [iobCustomer.email],
        params: {
          deviceInfo: deviceDetail.filter(Boolean).join(' '),
          loginTime: DateTime.now().setZone('Asia/Kolkata').toFormat('dd-MM-yyyy HH:mm:ss'),
        },
      };
      await EmailQueue.sendInstant(emailOptions);
    }
    return initiate;
  }

  public async getAccountLockStatus(
    authUser: Mobile,
    simBindingSignature: string,
  ): Promise<{
    isUnlocked: boolean;
    unlocksIn?: string;
    action?: { screen: CustomerScreenEnum };
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const iobCustomer = await this.getIobCustomer(customer.id);

    if (
      !iobCustomer.simBindingCompleted ||
      !iobCustomer.simBindingInfo ||
      Utils.isEmptyObject(iobCustomer.simBindingInfo)
    ) {
      throw new UnProcessableException('Sim Binding not done');
    }

    const simBindingRequired = await this.checkIfSimBindingRequired(iobCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        isUnlocked: true,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN },
      };
    }

    if (!iobCustomer.mpinSetup) {
      throw new UnProcessableException('Cannot continue, M-pin not setup');
    }

    if (!iobCustomer.mpinLocked) {
      return {
        isUnlocked: true,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
      };
    }

    const unlockTime = iobCustomer.mpinLockedAt.plus({ hours: 24 });
    const currentTime = DateTime.now();

    if (unlockTime < currentTime) {
      IobCustomerDetail.updateOneBy({ id: iobCustomer.id }, { mpinLocked: false });
      IobCustomerDetailsNovio.updateOneBy({ id: iobCustomer.id }, { mpinLocked: false }).catch((error) => {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_MPIN_AUTO_UNLOCK,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomer.customerId },
        });
      });
      return {
        isUnlocked: true,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
      };
    }

    const remainingTime = unlockTime.diff(currentTime, ['hours', 'minutes']);
    const remainingHours = remainingTime.hours;
    const remainingMinutes = Math.ceil(remainingTime.minutes);

    const unlocksIn = `Retry in ${remainingHours?.toString().padStart(2, '0')}:${remainingMinutes
      .toString()
      ?.padStart(2, '0')} hours`;

    return { isUnlocked: false, unlocksIn };
  }

  public async getScreenAndActionForIobBanner({
    iobLeadDetails,
    simBindingSignature,
  }: {
    iobLeadDetails: IobCustomerDetail;
    simBindingSignature: string;
  }): Promise<{
    target: OfferBannerTargetEnum;
    targetScreen?: CustomerScreenEnum;
    simBindingRequired?: boolean;
  }> {
    const simBindingRequired = await this.verifySimBindingDetailIsInvalid(iobLeadDetails, simBindingSignature);

    if (simBindingRequired || !iobLeadDetails.simBindingInitiated || !iobLeadDetails.simBindingCompleted) {
      return {
        simBindingRequired: true,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.SELECT_SIM_FOR_IOB_BINDING_SCREEN,
      };
    }

    if (!iobLeadDetails.mpinSetup) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.MPIN_SETUP_SCREEN,
      };
    }

    if (iobLeadDetails.mpinLocked) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN,
      };
    }

    if (!iobLeadDetails.isMpinValidated) {
      return {
        simBindingRequired,
        target: OfferBannerTargetEnum.INAPP,
        targetScreen: CustomerScreenEnum.MPIN_SCREEN,
      };
    }

    return {
      simBindingRequired: false,
      target: OfferBannerTargetEnum.WEBVIEW,
    };
  }
}

export default new IobSimBindingService();
