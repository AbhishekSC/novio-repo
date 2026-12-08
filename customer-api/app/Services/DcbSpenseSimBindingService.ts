import path from 'path';
import fs from 'fs';
import Application from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';
import crypto from 'crypto';
import Event from '@ioc:Adonis/Core/Event';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import Utils from 'App/Utils/Utils';
import { CustomerScreenEnum, SimBindingExclusionList, SpenseLender } from 'Contracts/enums/Customer';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import {
  BindResponseType,
  InitiateResponseType,
  SimBindingDeviceInfo,
  StatusResponseType,
} from 'Contracts/types/SimBinding';
import { DateTime } from 'luxon';
import DcbSpesenService from 'App/Libraries/DcbSpense';
import CustomerService from './CustomerService';
import Mobile from 'App/Models/Mobile';
import CustomerDevice from 'App/Models/CustomerDevice';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { AppPlatform, ResponseStatusEnum } from 'Contracts/enums/Core';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import MasterDataService from './MasterDataService';
import MonitoringService from './MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';

class DcbSpenseSimBindingService {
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

  public async getDcbCustomer(customerId: number): Promise<DcbCustomerDetail> {
    const dcbCustomerDetails = await DcbCustomerDetail.findOneBy({ customerId });
    if (!dcbCustomerDetails) {
      throw new UnProcessableException('You are not registered for DCB Card');
    }

    return dcbCustomerDetails;
  }

  public async getCustomerCode(dcbCustomer: DcbCustomerDetail): Promise<string> {
    await dcbCustomer.load('customer', (query) => {
      query.select(['id', 'code']);
    });

    return dcbCustomer?.customer?.code;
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
    dcbCustomerDetail: DcbCustomerDetail,
    simBindingSignature: string,
  ): Promise<boolean> {
    if (!dcbCustomerDetail.cardIssued || !dcbCustomerDetail.simBindingInitiated) {
      return false;
    }

    if (!dcbCustomerDetail.simBindingCompleted) {
      return true;
    }

    return this.verifySimBindingDetailIsInvalid(dcbCustomerDetail, simBindingSignature);
  }

  public async verifySimBindingDetailIsInvalid(
    dcbCustomerDetail: DcbCustomerDetail,
    simBindingSignature: string,
  ): Promise<boolean> {
    const customerCode = await this.getCustomerCode(dcbCustomerDetail);
    if (
      SimBindingExclusionList.includes(customerCode) &&
      dcbCustomerDetail.simBindingCompleted &&
      dcbCustomerDetail.cardIssued
    ) {
      return false;
    }
    if (
      !dcbCustomerDetail.simBindingInfo ||
      Utils.isEmptyObject(dcbCustomerDetail.simBindingInfo) ||
      !dcbCustomerDetail.simBindingInfo.deviceId ||
      !dcbCustomerDetail.simBindingInfo.simIdentifier ||
      !simBindingSignature
    ) {
      return true;
    }

    try {
      const decryptedData = await this.decryptSimBindingSignature(simBindingSignature);
      let status = false;
      if (
        decryptedData.deviceInfo?.deviceId !== dcbCustomerDetail.simBindingInfo.deviceId ||
        decryptedData.deviceInfo?.simIdentifier !== dcbCustomerDetail.simBindingInfo.simIdentifier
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
      const dcbCustomer = await this.getDcbCustomer(customerId);
      if (!dcbCustomer.cardIssued) {
        return {
          success: false,
          message: 'Cannot continue with sim binding before card is issued.',
          action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
        };
      }

      const simBindingInitiatedCount = !dcbCustomer.simBindingInitiatedCount
        ? 1
        : ++dcbCustomer.simBindingInitiatedCount;

      await DcbCustomerDetail.validateUpdate(dcbCustomer.id, {
        simBindingInitiated: true,
        simBindingCompleted: false,
        dcbSpenseDeviceBindingStatus: false,
        mpinSetup: false,
        isMpinValidated: false,
        mpinLocked: false,
        simBindingStatus: SimBindingStatusEnum.INITIATED,
        simBindingHash: null,
        simBindingBindCreatedAt: null,
        simBindingHashCreatedAt: null,
        simBindingInitiatedCount,
      });

      Event.emit('mixpanel:dcb_spense_sim_binding_tracking', {
        customerId: dcbCustomer.customerId,
        step: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_INITIATED,
      });

      const maskedMobile = Utils.maskMobileForSimBinding(dcbCustomer.mobile);

      return {
        success: true,
        maskedMobile,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN, lenderId: SpenseLender.SBM },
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
      const dcbCustomer = await this.getDcbCustomer(customerId);

      if (!dcbCustomer.simBindingInitiated) {
        return {
          success: false,
          message: 'Sim binding process not initiated',
          action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
        };
      }

      const { virtualMobileNumber, simBindingProvider } = MasterDataService.virtualMobileNumber(
        dcbCustomer.meta?.simBindingProvider,
      );
      const dcbCustomerMeta = Object.assign({}, dcbCustomer.meta, { simBindingProvider });

      if (
        dcbCustomer.simBindingHash &&
        dcbCustomer.simBindingHashCreatedAt &&
        Math.abs(DateTime.now().diff(dcbCustomer.simBindingHashCreatedAt, 'minutes').minutes) <= 3
      ) {
        if (deviceInfo.deviceId !== dcbCustomer.simBindingInfo.deviceId) {
          return {
            success: false,
            message: 'Please retry after a couple of minutes',
          };
        } else {
          await DcbCustomerDetail.validateUpdate(dcbCustomer.id, {
            simBindingBindCreatedAt: DateTime.now(),
            meta: dcbCustomerMeta,
          });

          return {
            success: true,
            hash: dcbCustomer.simBindingHash,
            providerNumber: Number(virtualMobileNumber),
          };
        }
      }
      const customerDevice = await CustomerDevice.findOneBy({ customerId });
      if (!customerDevice) {
        throw new UnProcessableException('Customer device info not found');
      }
      const simBindingHash = `DCB${this.generateSimBindingSmsHash({ ...deviceInfo, mobile: dcbCustomer.mobile })}`;

      Event.emit('mixpanel:dcb_spense_sim_binding_tracking', {
        customerId,
        step: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_BIND,
        dcbSimBinding: {
          deviceId: deviceInfo.deviceId,
          simIdentifier: deviceInfo.simIdentifier,
          hash: simBindingHash,
          vmn: virtualMobileNumber,
        },
      });

      let dcbDeviceBindingStatus = true;
      if (deviceInfo.deviceId !== dcbCustomer?.simBindingInfo?.deviceId) {
        const deviceSimBinding = await DcbSpesenService.deviceSimBinding(dcbCustomer, {
          phone: String(dcbCustomer.mobile),
          email: dcbCustomer.email,
          ip: deviceInfo.ip,
          deviceUuid: deviceInfo.deviceId,
          prospectId: dcbCustomer.dcbSpenseUserId,
          osVersion: String(customerDevice.deviceInfo?.osVersion) || '14',
          model: customerDevice.deviceInfo?.model || '',
          appVersion: customerDevice.deviceInfo.appVersion || '',
          manufacturer: customerDevice.deviceInfo.manufacturer || 'google',
        });
        if (!deviceSimBinding.response && deviceSimBinding.status === ResponseStatusEnum.FAILED) {
          throw new UnProcessableException('Something went wrong. Please try again later');
        }
        dcbDeviceBindingStatus = deviceSimBinding?.response?.type === 'success';
      }

      await DcbCustomerDetail.validateUpdate(dcbCustomer.id, {
        simBindingStatus: SimBindingStatusEnum.HASH_CREATED,
        simBindingInfo: deviceInfo,
        simBindingHash,
        simBindingCompleted: false,
        dcbSpenseDeviceBindingStatus: dcbDeviceBindingStatus,
        simBindingHashCreatedAt: DateTime.now(),
        simBindingBindCreatedAt: DateTime.now(),
        meta: dcbCustomerMeta,
      });

      MonitoringService.logMetric({
        code: MonitoringCode.DCB_SPENSE_SIM_BINDING_INITIATED,
        attributes: {
          customerId,
          virtualMobileNumber,
          simBindingProvider,
        },
        status: 'success',
      });

      return {
        success: true,
        hash: simBindingHash,
        providerNumber: Number(virtualMobileNumber),
      };
    } catch (error) {
      MonitoringService.logMetric({
        code: MonitoringCode.DCB_SPENSE_SIM_BINDING_INITIATED,
        attributes: {
          customerId,
        },
        error,
        status: 'error',
      });

      return {
        success: false,
        message: 'Something went wrong',
      };
    }
  }

  public async status(customerId: number): Promise<StatusResponseType> {
    try {
      const dcbCustomer = await this.getDcbCustomer(customerId);

      if (dcbCustomer.simBindingStatus === SimBindingStatusEnum.COMPLETED && dcbCustomer.simBindingCompleted) {
        return {
          success: true,
          error: false,
          action: {
            screen: CustomerScreenEnum.MPIN_SETUP_SCREEN,
          },
        };
      }

      if (dcbCustomer.simBindingStatus === SimBindingStatusEnum.FAILED) {
        return {
          success: false,
          error: true,
          message:
            'Please try again. Ensure you have a stable network connection and sufficient balance to send an SMS.',
        };
      }

      if (dcbCustomer.simBindingStatus === SimBindingStatusEnum.MOBILE_MISMATCH) {
        return {
          success: false,
          error: true,
          message: "Number doesn't match. Retry with correct SIM.",
        };
      }

      if (
        dcbCustomer.simBindingInitiated &&
        !dcbCustomer.simBindingCompleted &&
        dcbCustomer.simBindingBindCreatedAt &&
        Math.abs(DateTime.now().diff(dcbCustomer.simBindingBindCreatedAt, 'minutes').minutes) <= 1
      ) {
        return {
          success: false,
          error: false,
        };
      }

      if (
        dcbCustomer.simBindingBindCreatedAt &&
        Math.abs(DateTime.now().diff(dcbCustomer.simBindingBindCreatedAt, 'minutes').minutes) >= 1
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
  ): Promise<{ success: boolean; message?: string; action: { screen: CustomerScreenEnum; lenderId?: SpenseLender } }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const dcbCustomer = await this.getDcbCustomer(customer.id);

    const simBindingRequired = await this.checkIfSimBindingRequired(dcbCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        success: false,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN },
      };
    }

    if (dcbCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    if (!dcbCustomer.simBindingCompleted || !dcbCustomer.simBindingInfo) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN },
      };
    }

    await DcbCustomerDetail.updateOneBy({ customerId: customer.id }, { mpinSetup: true });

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
    action: { screen: CustomerScreenEnum; lenderId?: SpenseLender };
    message?: string;
    retriesLeft?: number;
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const dcbCustomer = await this.getDcbCustomer(customer.id);

    const simBindingRequired = await this.checkIfSimBindingRequired(dcbCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN },
      };
    }

    if (!dcbCustomer.mpinSetup) {
      return {
        success: false,
        message: 'Cannot continue, M-pin not setup',
        action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN },
      };
    }

    if (dcbCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    if (isMpinCorrect) {
      await DcbCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount: 0, mpinLastRetryAt: null, isMpinValidated: true },
      );

      return {
        success: true,
        action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
      };
    }

    if (!dcbCustomer.mpinLastRetryAt) {
      await DcbCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
      );
      return {
        success: false,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
        retriesLeft: 4,
      };
    }

    if (dcbCustomer.mpinLastRetryAt && dcbCustomer.mpinRetryCount > 0) {
      const today = DateTime.now().startOf('day');
      const lastRetryDate = DateTime.fromMillis(dcbCustomer.mpinLastRetryAt.valueOf()).startOf('day');
      if (!today.equals(lastRetryDate)) {
        await DcbCustomerDetail.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
        );
        return {
          success: false,
          action: { screen: CustomerScreenEnum.MPIN_SCREEN },
          retriesLeft: 4,
        };
      }

      if (dcbCustomer.mpinRetryCount === 4) {
        await DcbCustomerDetail.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 0, mpinLastRetryAt: null, mpinLocked: true, mpinLockedAt: DateTime.now() },
        );
        return {
          success: false,
          action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
        };
      }

      const mpinRetryCount = dcbCustomer.mpinRetryCount + 1;
      const totalRetryCount = 5;
      await DcbCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount, mpinLastRetryAt: DateTime.now() },
      );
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
  ): Promise<{ success: boolean; message?: string; action?: { screen: CustomerScreenEnum; lenderId?: SpenseLender } }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const dcbCustomer = await this.getDcbCustomer(customer.id);

    if (!dcbCustomer.simBindingCompleted || !dcbCustomer.simBindingInfo) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN },
      };
    }

    if (!dcbCustomer.mpinSetup) {
      return {
        success: false,
        message: 'Cannot continue, M-pin not setup',
        action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN },
      };
    }

    if (dcbCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    const updateCustomerDetail = await DcbCustomerDetail.updateOneBy(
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
    return { success: true };
  }

  public async resetMpin(
    authUser: Mobile,
  ): Promise<{ success: boolean; action: { screen: CustomerScreenEnum }; retriesLeft?: number }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    const dcbCustoemr = await this.getDcbCustomer(customer.id);
    const [initiate, deviceInformation] = await Promise.all([
      this.initiate(customer.id),
      CustomerDevice.findOneBy({ customerId: customer.id }),
    ]);

    if (dcbCustoemr.email && deviceInformation) {
      const { deviceInfo } = deviceInformation;
      const deviceDetail = [deviceInformation.platform, deviceInfo.model, deviceInfo.osVersion];
      if (deviceInformation.platform === AppPlatform.ANDROID) {
        deviceDetail.splice(1, 0, deviceInfo.brand);
      }
      const emailOptions: EmailQueueOptions = {
        template: EmailTemplateEnum.DCB_MPIN_CHANGE_ATTEMPT,
        email: [dcbCustoemr.email],
        params: {
          deviceInfo: deviceDetail.filter(Boolean).join(' '),
          loginTime: DateTime.now().setZone('Asia/Kolkata').toFormat('dd-MM-yyyy HH:mm:ss'),
        },
      };
      await EmailQueue.send(emailOptions);
    }
    return initiate;
  }

  public async getAccountLockStatus(
    authUser: Mobile,
    simBindingSignature: string,
  ): Promise<{
    isUnlocked: boolean;
    unlocksIn?: string;
    action?: { screen: CustomerScreenEnum; lenderId?: SpenseLender };
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const dcbCustomer = await this.getDcbCustomer(customer.id);

    if (
      !dcbCustomer.simBindingCompleted ||
      !dcbCustomer.simBindingInfo ||
      Utils.isEmptyObject(dcbCustomer.simBindingInfo)
    ) {
      throw new UnProcessableException('Sim Binding not done');
    }

    const simBindingRequired = await this.checkIfSimBindingRequired(dcbCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        isUnlocked: true,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_DCB_BINDING_SCREEN, lenderId: SpenseLender.SBM },
      };
    }

    if (!dcbCustomer.mpinSetup) {
      throw new UnProcessableException('Cannot continue, M-pin not setup');
    }

    if (!dcbCustomer.mpinLocked) {
      return {
        isUnlocked: true,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
      };
    }

    const unlockTime = dcbCustomer.mpinLockedAt.plus({ hours: 24 });
    const currentTime = DateTime.now();

    if (unlockTime < currentTime) {
      DcbCustomerDetail.updateOneBy({ id: dcbCustomer.id }, { mpinLocked: false });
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
}

export default new DcbSpenseSimBindingService();
