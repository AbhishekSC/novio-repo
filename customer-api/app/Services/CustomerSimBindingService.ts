import Application from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';
import Event from '@ioc:Adonis/Core/Event';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { DateTime } from 'luxon';
import { validator } from '@ioc:Adonis/Core/Validator';

import UnProcessableException from 'App/Exceptions/UnProcessableException';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import { CustomerScreenEnum, SimBindingExclusionList, SpenseLender } from 'Contracts/enums/Customer';
import Mobile from 'App/Models/Mobile';
import CustomerService from './CustomerService';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';
import SmsProviderSimBindingWebhook from 'App/Models/SmsProviderSimBindingWebhook';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';
import {
  InitiateResponseType,
  BindResponseType,
  StatusResponseType,
  ValidateSimBindingResponseType,
  SimBindingDeviceInfo,
} from 'Contracts/types/SimBinding';
import CustomerDevice, { DeviceInfo } from 'App/Models/CustomerDevice';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import SpenseService from 'App/Libraries/Spense';
import { AppPlatform, ResponseStatusEnum } from 'Contracts/enums/Core';
import KaleyraWebhookLog from 'App/Models/KaleyraWebhookLog';
import { KaleyraSimBindingCallbackApiResponseType } from 'Contracts/types/Kaleyra';
import KaleyraCallbackResponseValidator from 'App/Validators/Requests/KaleyraCallbackResponseValidator';
import MonitoringService from './MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import EmailQueue, { EmailQueueOptions } from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import MasterDataService from './MasterDataService';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';

class CustomerSimBindingService {
  public async getSbmCustomer(customerId: number): Promise<SbmCustomerDetail> {
    const sbmCustomerDetails = await SbmCustomerDetail.findOneBy({ customerId });
    if (!sbmCustomerDetails) {
      throw new UnProcessableException('You are not registered for SBM Card');
    }

    return sbmCustomerDetails;
  }

  public async getCustomerCode(sbmCustomer: SbmCustomerDetail): Promise<string> {
    await sbmCustomer.load('customer', (query) => {
      query.select(['id', 'code']);
    });

    return sbmCustomer?.customer?.code;
  }

  public async initiate(customerId: number): Promise<InitiateResponseType> {
    try {
      const sbmCustomer = await this.getSbmCustomer(customerId);
      const customerCode = await this.getCustomerCode(sbmCustomer);

      if (SimBindingExclusionList.includes(customerCode) && sbmCustomer.simBindingCompleted && sbmCustomer.cardIssued) {
        return {
          success: false,
          action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
        };
      }

      if (!sbmCustomer.cardIssued) {
        return {
          success: false,
          message: 'Cannot continue with sim binding before card is issued.',
          action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
        };
      }

      const simBindingInitiatedCount = !sbmCustomer.simBindingInitiatedCount
        ? 1
        : ++sbmCustomer.simBindingInitiatedCount;

      await SbmCustomerDetail.validateUpdate(sbmCustomer.id, {
        simBindingInitiated: true,
        simBindingCompleted: false,
        spenseDeviceBindingStatus: false,
        //TODO: MPIN and BIOMETRIC Flag and createdDate reset
        mpinSetup: false,
        isMpinValidated: false,
        mpinResetLocked: false,
        mpinPanLocked: false,
        mpinLocked: false,
        simBindingStatus: SimBindingStatusEnum.INITIATED,
        simBindingHash: null,
        simBindingBindCreatedAt: null,
        simBindingHashCreatedAt: null,
        simBindingInitiatedCount,
      });

      Event.emit('mixpanel:sim_binding_tracking', {
        customerId: sbmCustomer.customerId,
        step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.SBM_SIM_BINDING_INITIATED,
      });

      const maskedMobile = Utils.maskMobileForSimBinding(sbmCustomer.mobile);

      return {
        success: true,
        maskedMobile,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN, lenderId: SpenseLender.SBM },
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
      const sbmCustomer = await this.getSbmCustomer(customerId);

      if (!sbmCustomer.simBindingInitiated) {
        return {
          success: false,
          message: 'Sim binding process not initiated',
          action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
        };
      }

      const { virtualMobileNumber, simBindingProvider } = MasterDataService.virtualMobileNumber(
        sbmCustomer.meta?.simBindingProvider,
      );
      const sbmCustomerMeta = Object.assign({}, sbmCustomer.meta, { simBindingProvider });
      if (
        sbmCustomer.simBindingHash &&
        sbmCustomer.simBindingHashCreatedAt &&
        Math.abs(DateTime.now().diff(sbmCustomer.simBindingHashCreatedAt, 'minutes').minutes) <= 3
      ) {
        //TODO: do we have to restrict number of accepted hashing request in a day ?
        if (deviceInfo.deviceId !== sbmCustomer.simBindingInfo.deviceId) {
          return {
            success: false,
            message: 'Please retry after a couple of minutes',
          };
        } else {
          await SbmCustomerDetail.validateUpdate(sbmCustomer.id, {
            simBindingBindCreatedAt: DateTime.now(),
            meta: sbmCustomerMeta,
          });

          return {
            success: true,
            hash: sbmCustomer.simBindingHash,
            providerNumber: Number(virtualMobileNumber),
          };
        }
      }

      const simBindingHash = `SBM${this.generateSimBindingSmsHash({ ...deviceInfo, mobile: sbmCustomer.mobile })}`;

      Event.emit('mixpanel:sim_binding_tracking', {
        customerId,
        step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.SBM_SIM_BINDING_BIND,
        sbmSimBinding: {
          deviceId: deviceInfo.deviceId,
          simIdentifier: deviceInfo.simIdentifier,
          hash: simBindingHash,
          vmn: virtualMobileNumber,
        },
      });

      // TODO: also send optional fields in spense api
      const deviceSimBinding = await SpenseService.deviceSimBinding(sbmCustomer.customerId, {
        phone: String(sbmCustomer.mobile),
        email: sbmCustomer.email,
        ip: deviceInfo.ip,
        deviceUuid: deviceInfo.deviceId,
      });

      if (!deviceSimBinding.response && deviceSimBinding.status === ResponseStatusEnum.FAILED) {
        throw new UnProcessableException('Something went wrong. Please try again later');
      }

      await SbmCustomerDetail.validateUpdate(sbmCustomer.id, {
        simBindingStatus: SimBindingStatusEnum.HASH_CREATED,
        simBindingInfo: deviceInfo,
        simBindingHash,
        simBindingCompleted: false,
        spenseDeviceBindingStatus: deviceSimBinding?.response?.type === 'success',
        simBindingHashCreatedAt: DateTime.now(),
        simBindingBindCreatedAt: DateTime.now(),
        meta: sbmCustomerMeta,
      });

      MonitoringService.logMetric({
        code: MonitoringCode.SPENSE_SIM_BINDING_INITIATED,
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
        code: MonitoringCode.SPENSE_SIM_BINDING_INITIATED,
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
      const sbmCustomer = await this.getSbmCustomer(customerId);
      const customerCode = await this.getCustomerCode(sbmCustomer);

      if (SimBindingExclusionList.includes(customerCode)) {
        const webhookResponse = { from: `91${sbmCustomer.mobile}`, message: sbmCustomer.simBindingHash };
        await this.callback(webhookResponse as KaleyraSimBindingCallbackApiResponseType);
        await sbmCustomer.refresh();
      }

      if (sbmCustomer.simBindingStatus === SimBindingStatusEnum.COMPLETED && sbmCustomer.simBindingCompleted) {
        return {
          success: true,
          error: false,
          action: {
            screen: CustomerScreenEnum.MPIN_SETUP_SCREEN,
          },
        };
      }

      if (sbmCustomer.simBindingStatus === SimBindingStatusEnum.FAILED) {
        return {
          success: false,
          error: true,
          message:
            'Please try again. Ensure you have a stable network connection and sufficient balance to send an SMS.',
        };
      }

      if (sbmCustomer.simBindingStatus === SimBindingStatusEnum.MOBILE_MISMATCH) {
        return {
          success: false,
          error: true,
          message: "Number doesn't match. Retry with correct SIM.",
        };
      }

      if (
        sbmCustomer.simBindingInitiated &&
        !sbmCustomer.simBindingCompleted &&
        sbmCustomer.simBindingBindCreatedAt &&
        Math.abs(DateTime.now().diff(sbmCustomer.simBindingBindCreatedAt, 'minutes').minutes) <= 1
      ) {
        return {
          success: false,
          error: false,
        };
      }

      if (
        sbmCustomer.simBindingBindCreatedAt &&
        Math.abs(DateTime.now().diff(sbmCustomer.simBindingBindCreatedAt, 'minutes').minutes) >= 1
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

  public async callback(
    callbackResponse: KaleyraSimBindingCallbackApiResponseType,
  ): Promise<{ success: boolean; message?: string }> {
    const kaleyraWebhookLog = await KaleyraWebhookLog.create({
      response: callbackResponse,
    });

    let mobile = callbackResponse.from;
    const hash = callbackResponse.message;
    const serviceProvider = SimBindingServiceProviderEnum.KALEYRA;

    if (mobile.length > 10) {
      mobile = mobile.slice(-10);
    }

    if (hash.startsWith('DCB')) {
      return this.handleDcbCallback(mobile, hash, serviceProvider, kaleyraWebhookLog);
    } else if (hash.startsWith('IOB')) {
      return this.handleIobCallback(mobile, hash, serviceProvider, kaleyraWebhookLog);
    } else if (hash.startsWith('SBM')) {
      return this.handleSbmCallback(mobile, hash, serviceProvider, kaleyraWebhookLog);
    }

    return { success: false, message: 'Invalid hash' };
  }

  public async handleSbmCallback(
    mobile: string,
    hash: string,
    serviceProvider: SimBindingServiceProviderEnum,
    kaleyraWebhookLog: KaleyraWebhookLog,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      await validator.validate(
        new KaleyraCallbackResponseValidator({
          mobile: Number(mobile),
          hash,
        }),
      );

      const [sbmCustomerByMobile, sbmCustomerByHash] = await Promise.all([
        SbmCustomerDetail.findOneBy({ mobile: Number(mobile) }),
        SbmCustomerDetail.findOneBy({ simBindingHash: hash }),
      ]);

      if (!sbmCustomerByMobile) {
        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'Not an SBM Customer',
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SIM_BINDING_INVALID_FROM_NO_CUSTOMER,
          status: 'error',
          attributes: {
            simBindingCallbackFrom: mobile,
          },
        });
        return { success: false, message: 'Error in saving response' };
      }

      if (!sbmCustomerByHash) {
        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'Invalid hash',
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SIM_BINDING_INVALID_HASH_NO_CUSTOMER,
          status: 'error',
          attributes: {
            simBindingCallbackHash: hash,
          },
        });
        return { success: false, message: 'Error in saving response' };
      }

      if (sbmCustomerByHash && sbmCustomerByHash.customerId !== sbmCustomerByMobile?.customerId) {
        await SbmCustomerDetail.validateUpdate(sbmCustomerByHash.id, {
          simBindingStatus: SimBindingStatusEnum.MOBILE_MISMATCH,
          simBindingHash: null,
          simBindingHashCreatedAt: null,
          simBindingCompleted: false,
          spenseDeviceBindingStatus: false,
        });
      }

      await SmsProviderSimBindingWebhook.validateCreate({
        content: hash,
        mobile,
        provider: serviceProvider,
        customerId: sbmCustomerByMobile.customerId,
      });

      const eventData = {
        callbackFrom: mobile,
        callbackMessage: hash,
        serviceProvider: serviceProvider,
      };

      if (
        sbmCustomerByMobile?.simBindingHashCreatedAt &&
        Math.abs(DateTime.now().diff(sbmCustomerByMobile?.simBindingHashCreatedAt, 'minutes').minutes) >= 1
      ) {
        await SbmCustomerDetail.validateUpdate(sbmCustomerByMobile.id, {
          simBindingStatus: SimBindingStatusEnum.FAILED,
          simBindingHash: null,
          simBindingHashCreatedAt: null,
          simBindingCompleted: false,
          spenseDeviceBindingStatus: false,
        });

        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'SMS binding window Timeout',
        });

        Event.emit('mixpanel:sim_binding_tracking', {
          customerId: sbmCustomerByMobile.customerId,
          step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
          eventName: MixPanelEventsEnum.SBM_SIM_BINDING_SMS_WEBHOOK,
          sbmSimBinding: {
            ...eventData,
            errorMessage: 'SMS binding window Timeout',
          },
        });

        return { success: false, message: 'Error in saving response' };
      }

      await SbmCustomerDetail.validateUpdate(sbmCustomerByMobile.id, {
        simBindingStatus: SimBindingStatusEnum.COMPLETED,
        simBindingCompleted: true,
        simBindingHash: null,
        simBindingInfo: Object.assign({}, sbmCustomerByMobile.simBindingInfo, { serviceProvider }),
      });

      await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, { processed: true, processedAt: DateTime.local() });

      Event.emit('mixpanel:sim_binding_tracking', {
        customerId: sbmCustomerByMobile.customerId,
        step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.SBM_SIM_BINDING_SMS_WEBHOOK,
        sbmSimBinding: {
          ...eventData,
        },
      });

      return { success: true };
    } catch (error) {
      await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      return { success: false, message: 'Error in saving response' };
    }
  }

  public async handleDcbCallback(
    mobile: string,
    hash: string,
    serviceProvider: SimBindingServiceProviderEnum,
    kaleyraWebhookLog: KaleyraWebhookLog,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      await validator.validate(
        new KaleyraCallbackResponseValidator({
          mobile: Number(mobile),
          hash,
        }),
      );

      const [dcbCustomerByMobile, dcbCustomerByHash] = await Promise.all([
        DcbCustomerDetail.findOneBy({ mobile: Number(mobile) }),
        DcbCustomerDetail.findOneBy({ simBindingHash: hash }),
      ]);

      if (!dcbCustomerByMobile) {
        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'Not a DCB Customer',
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SIM_BINDING_INVALID_FROM_NO_CUSTOMER,
          status: 'error',
          attributes: {
            simBindingCallbackFrom: mobile,
          },
        });
        return { success: false, message: 'Error in saving response' };
      }

      if (!dcbCustomerByHash) {
        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'Invalid hash',
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SIM_BINDING_INVALID_HASH_NO_CUSTOMER,
          status: 'error',
          attributes: {
            simBindingCallbackHash: hash,
          },
        });
        return { success: false, message: 'Error in saving response' };
      }

      if (dcbCustomerByHash && dcbCustomerByHash.customerId !== dcbCustomerByMobile?.customerId) {
        await DcbCustomerDetail.validateUpdate(dcbCustomerByHash.id, {
          simBindingStatus: SimBindingStatusEnum.MOBILE_MISMATCH,
          simBindingHash: null,
          simBindingHashCreatedAt: null,
          simBindingCompleted: false,
          dcbSpenseDeviceBindingStatus: false,
        });
      }

      await SmsProviderSimBindingWebhook.validateCreate({
        content: hash,
        mobile,
        provider: serviceProvider,
        customerId: dcbCustomerByMobile.customerId,
      });

      const eventData = {
        callbackFrom: mobile,
        callbackMessage: hash,
        serviceProvider: serviceProvider,
      };

      if (
        dcbCustomerByMobile?.simBindingHashCreatedAt &&
        Math.abs(DateTime.now().diff(dcbCustomerByMobile?.simBindingHashCreatedAt, 'minutes').minutes) >= 1
      ) {
        await DcbCustomerDetail.validateUpdate(dcbCustomerByMobile.id, {
          simBindingStatus: SimBindingStatusEnum.FAILED,
          simBindingHash: null,
          simBindingHashCreatedAt: null,
          simBindingCompleted: false,
          dcbSpenseDeviceBindingStatus: false,
        });

        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'SMS binding window Timeout',
        });

        Event.emit('mixpanel:dcb_spense_sim_binding_tracking', {
          customerId: dcbCustomerByMobile.customerId,
          step: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_TRACKING,
          eventName: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_SMS_WEBHOOK,
          sbmSimBinding: {
            ...eventData,
            errorMessage: 'SMS binding window Timeout',
          },
        });

        return { success: false, message: 'Error in saving response' };
      }

      await DcbCustomerDetail.validateUpdate(dcbCustomerByMobile.id, {
        simBindingStatus: SimBindingStatusEnum.COMPLETED,
        simBindingCompleted: true,
        simBindingHash: null,
        simBindingInfo: Object.assign({}, dcbCustomerByMobile.simBindingInfo, { serviceProvider }),
      });

      await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, { processed: true, processedAt: DateTime.local() });

      Event.emit('mixpanel:dcb_spense_sim_binding_tracking', {
        customerId: dcbCustomerByMobile.customerId,
        step: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.DCB_SPENSE_SIM_BINDING_SMS_WEBHOOK,
        sbmSimBinding: {
          ...eventData,
        },
      });

      return { success: true };
    } catch (error) {
      await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      return { success: false, message: 'Error in saving response' };
    }
  }

  public async handleIobCallback(
    mobile: string,
    hash: string,
    serviceProvider: SimBindingServiceProviderEnum,
    kaleyraWebhookLog: KaleyraWebhookLog,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      await validator.validate(
        new KaleyraCallbackResponseValidator({
          mobile: Number(mobile),
          hash,
        }),
      );

      const [iobCustomerByMobile, iobCustomerByHash] = await Promise.all([
        IobCustomerDetail.findOneBy({ mobile: Number(mobile) }),
        IobCustomerDetail.findOneBy({ simBindingHash: hash }),
      ]);

      if (!iobCustomerByMobile) {
        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'Not an IOB Customer',
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SIM_BINDING_INVALID_FROM_NO_CUSTOMER,
          status: 'error',
          attributes: {
            simBindingCallbackFrom: mobile,
          },
        });
        return { success: false, message: 'Error in saving response' };
      }

      if (!iobCustomerByHash) {
        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'Invalid hash',
        });

        MonitoringService.logMetric({
          code: MonitoringCode.SIM_BINDING_INVALID_HASH_NO_CUSTOMER,
          status: 'error',
          attributes: {
            simBindingCallbackHash: hash,
          },
        });
        return { success: false, message: 'Error in saving response' };
      }

      if (iobCustomerByHash && iobCustomerByHash.customerId !== iobCustomerByMobile?.customerId) {
        await IobCustomerDetail.validateUpdate(iobCustomerByHash.id, {
          simBindingStatus: SimBindingStatusEnum.MOBILE_MISMATCH,
          simBindingHash: null,
          simBindingHashCreatedAt: null,
          simBindingCompleted: false,
        });

        try {
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerByHash.id, {
            simBindingStatus: SimBindingStatusEnum.MOBILE_MISMATCH,
            simBindingHash: null,
            simBindingHashCreatedAt: null,
            simBindingCompleted: false,
          });
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_WEBHOOK_MOBILE_MISMATCH,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: iobCustomerByHash.customerId },
          });
        }
      }

      await SmsProviderSimBindingWebhook.validateCreate({
        content: hash,
        mobile,
        provider: serviceProvider,
        customerId: iobCustomerByMobile.customerId,
      });

      const eventData = {
        callbackFrom: mobile,
        callbackMessage: hash,
        serviceProvider: serviceProvider,
      };

      if (
        iobCustomerByMobile?.simBindingHashCreatedAt &&
        Math.abs(DateTime.now().diff(iobCustomerByMobile?.simBindingHashCreatedAt, 'minutes').minutes) >= 1
      ) {
        await IobCustomerDetail.validateUpdate(iobCustomerByMobile.id, {
          simBindingStatus: SimBindingStatusEnum.FAILED,
          simBindingHash: null,
          simBindingHashCreatedAt: null,
          simBindingCompleted: false,
        });

        try {
          await IobCustomerDetailsNovio.validateUpdate(iobCustomerByMobile.id, {
            simBindingStatus: SimBindingStatusEnum.FAILED,
            simBindingHash: null,
            simBindingHashCreatedAt: null,
            simBindingCompleted: false,
          });
        } catch (error) {
          MonitoringService.logMetric({
            code: MonitoringCode.IOB_NOVIO_SYNC_WEBHOOK_TIMEOUT,
            status: 'error',
            error: { message: error instanceof Error ? error.message : String(error) },
            attributes: { customerId: iobCustomerByMobile.customerId },
          });
        }

        await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
          error: true,
          errorAt: DateTime.local(),
          errorDetails: 'SMS binding window Timeout',
        });

        Event.emit('mixpanel:iob_sim_binding_tracking', {
          customerId: iobCustomerByMobile.customerId,
          step: MixPanelEventsEnum.IOB_SIM_BINDING_TRACKING,
          eventName: MixPanelEventsEnum.IOB_SIM_BINDING_SMS_WEBHOOK,
          iobSimBinding: {
            ...eventData,
            errorMessage: 'SMS binding window Timeout',
          },
        });

        return { success: false, message: 'Error in saving response' };
      }

      await IobCustomerDetail.validateUpdate(iobCustomerByMobile.id, {
        simBindingStatus: SimBindingStatusEnum.COMPLETED,
        simBindingCompleted: true,
        simBindingHash: null,
        simBindingInfo: Object.assign({}, iobCustomerByMobile.simBindingInfo, { serviceProvider }),
      });

      try {
        await IobCustomerDetailsNovio.validateUpdate(iobCustomerByMobile.id, {
          simBindingStatus: SimBindingStatusEnum.COMPLETED,
          simBindingCompleted: true,
          simBindingHash: null,
          simBindingInfo: Object.assign({}, iobCustomerByMobile.simBindingInfo, { serviceProvider }),
        });
      } catch (error) {
        MonitoringService.logMetric({
          code: MonitoringCode.IOB_NOVIO_SYNC_WEBHOOK_SUCCESS,
          status: 'error',
          error: { message: error instanceof Error ? error.message : String(error) },
          attributes: { customerId: iobCustomerByMobile.customerId },
        });
      }

      await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, { processed: true, processedAt: DateTime.local() });

      Event.emit('mixpanel:iob_sim_binding_tracking', {
        customerId: iobCustomerByMobile.customerId,
        step: MixPanelEventsEnum.IOB_SIM_BINDING_TRACKING,
        eventName: MixPanelEventsEnum.IOB_SIM_BINDING_SMS_WEBHOOK,
        iobSimBinding: {
          ...eventData,
        },
      });

      return { success: true };
    } catch (error) {
      await KaleyraWebhookLog.validateUpdate(kaleyraWebhookLog.id, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      return { success: false, message: 'Error in saving response' };
    }
  }

  public async validate(customerId: number, simBindingSignature?: string): Promise<ValidateSimBindingResponseType> {
    try {
      const sbmCustomer = await this.getSbmCustomer(customerId);
      const customerSbmSummary = await CustomerSbmSummary.findOneBy({ customerId });

      if (customerSbmSummary?.cardClosed) {
        return {
          success: false,
          message: 'Card details not found',
          screen: null,
        };
      }

      if (!sbmCustomer || !sbmCustomer.cardIssued) {
        return {
          success: false,
          message: 'Card details not found',
          screen: null,
        };
      }

      if (!simBindingSignature) {
        return {
          success: true,
          screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN,
          lenderId: SpenseLender.SBM,
        };
      }

      const bindingRequired = await this.checkIfSimBindingRequired(sbmCustomer, simBindingSignature);

      if (bindingRequired) {
        return {
          success: true,
          screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN,
          lenderId: SpenseLender.SBM,
        };
      }

      return {
        success: true,
        screen: null,
      };
    } catch (error) {
      return {
        success: false,
        message: 'There was some error, please try again.',
        screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN,
        lenderId: SpenseLender.SBM,
      };
    }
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

  public async setupMpin(
    authUser: Mobile,
    simBindingSignature: string,
  ): Promise<{ success: boolean; message?: string; action: { screen: CustomerScreenEnum; lenderId?: SpenseLender } }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const sbmCustomer = await this.getSbmCustomer(customer.id);

    Event.emit('mixpanel:sim_binding_tracking', {
      customerId: customer.id,
      step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
      eventName: MixPanelEventsEnum.SBM_SIM_BINDING_STORE_MPIN,
    });

    const simBindingRequired = await this.checkIfSimBindingRequired(sbmCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        success: false,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN, lenderId: SpenseLender.SBM },
      };
    }

    if (sbmCustomer.mpinLocked || sbmCustomer.mpinResetLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    if (!sbmCustomer.simBindingCompleted || !sbmCustomer.simBindingInfo) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN, lenderId: SpenseLender.SBM },
      };
    }

    await SbmCustomerDetail.updateOneBy({ customerId: customer.id }, { mpinSetup: true });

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
    action: { screen: CustomerScreenEnum; lenderId?: SpenseLender.SBM };
    message?: string;
    retriesLeft?: number;
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const sbmCustomer = await this.getSbmCustomer(customer.id);

    const simBindingRequired = await this.checkIfSimBindingRequired(sbmCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN, lenderId: SpenseLender.SBM },
      };
    }

    if (!sbmCustomer.mpinSetup) {
      return {
        success: false,
        message: 'Cannot continue, M-pin not setup',
        action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN },
      };
    }

    if (sbmCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    if (isMpinCorrect) {
      await SbmCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount: 0, mpinLastRetryAt: null, isMpinValidated: true },
      );

      return {
        success: true,
        action: { screen: CustomerScreenEnum.CUSTOMER_DASHBOARD },
      };
    }

    if (!sbmCustomer.mpinLastRetryAt) {
      await SbmCustomerDetail.updateOneBy(
        { customerId: customer.id },
        { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
      );
      return {
        success: false,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
        retriesLeft: 4,
      };
    }

    if (sbmCustomer.mpinLastRetryAt && sbmCustomer.mpinRetryCount > 0) {
      const today = DateTime.now().startOf('day');
      const lastRetryDate = DateTime.fromMillis(sbmCustomer.mpinLastRetryAt.valueOf()).startOf('day');
      if (!today.equals(lastRetryDate)) {
        await SbmCustomerDetail.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 1, mpinLastRetryAt: DateTime.now() },
        );
        return {
          success: false,
          action: { screen: CustomerScreenEnum.MPIN_SCREEN },
          retriesLeft: 4,
        };
      }

      if (sbmCustomer.mpinRetryCount === 4) {
        await SbmCustomerDetail.updateOneBy(
          { customerId: customer.id },
          { mpinRetryCount: 0, mpinLastRetryAt: null, mpinLocked: true, mpinLockedAt: DateTime.now() },
        );
        return {
          success: false,
          action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
        };
      }

      const mpinRetryCount = sbmCustomer.mpinRetryCount + 1;
      const totalRetryCount = 5;
      await SbmCustomerDetail.updateOneBy(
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

  public async getCustomerMaskedPan(authUser: Mobile): Promise<{ start: string; end: string }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const sbmCustomer = await this.getSbmCustomer(customer.id);

    if (!sbmCustomer.simBindingCompleted || !sbmCustomer.mpinSetup) {
      throw new UnProcessableException('Sim Binding not done');
    }

    if (!customer.pan) {
      throw new UnProcessableException('PAN does not exist for this customer');
    }

    return {
      start: customer.pan.substring(0, 3),
      end: customer.pan.substring(customer.pan.length - 1),
    };
  }

  public async resetMpinInitiateSimBinding(
    authUser: Mobile,
  ): Promise<{ success: boolean; action: { screen: CustomerScreenEnum }; retriesLeft?: number }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    Event.emit('mixpanel:sim_binding_tracking', {
      customerId: customer.id,
      step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
      eventName: MixPanelEventsEnum.SBM_SIM_BINDING_RESET_MPIN,
    });

    const sbmCustomer = await this.getSbmCustomer(customer.id);
    const [initiate, deviceInformation] = await Promise.all([
      this.initiate(customer.id),
      CustomerDevice.findOneBy({ customerId: customer.id }),
    ]);

    if (sbmCustomer.email && deviceInformation) {
      const { deviceInfo } = deviceInformation;
      const deviceDetail = [deviceInformation.platform, deviceInfo.model, deviceInfo.osVersion];
      if (deviceInformation.platform === AppPlatform.ANDROID) {
        deviceDetail.splice(1, 0, deviceInfo.brand);
      }
      const emailOptions: EmailQueueOptions = {
        template: EmailTemplateEnum.SBM_MPIN_CHANGE_ATTEMPT,
        email: [sbmCustomer.email],
        params: {
          deviceInfo: deviceDetail.filter(Boolean).join(' '),
          loginTime: DateTime.now().setZone('Asia/Kolkata').toFormat('dd-MM-yyyy HH:mm:ss'),
        },
      };
      await EmailQueue.send(emailOptions);
    }
    return initiate;
  }

  public async resetMpin(
    authUser: Mobile,
    {
      simBindingSignature,
      confirmPan,
    }: {
      simBindingSignature: string;
      confirmPan: string;
    },
  ): Promise<{
    success: boolean;
    action: { screen: CustomerScreenEnum; lenderId?: SpenseLender };
    retriesLeft?: number;
  }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const sbmCustomer = await this.getSbmCustomer(customer.id);

    const simBindingRequired = await this.checkIfSimBindingRequired(sbmCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        success: false,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN, lenderId: SpenseLender.SBM },
      };
    }

    if (sbmCustomer.mpinLocked || sbmCustomer.mpinPanLocked || sbmCustomer.mpinResetLocked) {
      throw new UnProcessableException('Cannot continue. You are temporarily blocked');
    }

    if (!sbmCustomer.simBindingCompleted) {
      throw new UnProcessableException('Sim Binding not done');
    }

    if (!sbmCustomer.mpinSetup) {
      throw new UnProcessableException('Cannot reset. M-pin not setup');
    }

    if (customer.pan !== confirmPan) {
      return this.handlePanMismatch(sbmCustomer, customer);
    }

    return this.handleMpinReset(sbmCustomer, customer);
  }

  private async handlePanMismatch(
    sbmCustomer: SbmCustomerDetail,
    customer: Customer,
  ): Promise<{ success: boolean; action: { screen: CustomerScreenEnum }; retriesLeft?: number }> {
    if (!sbmCustomer.mpinPanLastRetryAt) {
      await this.updatePanRetry(customer.id, 1);
      return { success: false, action: { screen: CustomerScreenEnum.MPIN_FORGOT_PAN_SCREEN }, retriesLeft: 4 };
    }

    const today = DateTime.now().startOf('day');
    const lastRetryDate = DateTime.fromMillis(sbmCustomer.mpinPanLastRetryAt.valueOf()).startOf('day');

    if (!today.equals(lastRetryDate)) {
      await this.updatePanRetry(customer.id, 1);
      return { success: false, action: { screen: CustomerScreenEnum.MPIN_FORGOT_PAN_SCREEN }, retriesLeft: 4 };
    }

    if (sbmCustomer.mpinPanRetryCount === 4) {
      await this.lockPan(customer.id);
      throw new UnProcessableException('You have reached max tries for the Day');
    }

    await this.updatePanRetry(customer.id, sbmCustomer.mpinPanRetryCount + 1);
    return {
      success: false,
      action: { screen: CustomerScreenEnum.MPIN_FORGOT_PAN_SCREEN },
      retriesLeft: 4 - sbmCustomer.mpinPanRetryCount,
    };
  }

  private async updatePanRetry(customerId: number, count: number): Promise<void> {
    await SbmCustomerDetail.updateOneBy(
      { customerId },
      { mpinPanRetryCount: count, mpinPanLastRetryAt: DateTime.now() },
    );
  }

  private async lockPan(customerId: number): Promise<void> {
    await SbmCustomerDetail.updateOneBy(
      { customerId },
      { mpinPanRetryCount: 0, mpinPanLastRetryAt: null, mpinPanLocked: true, mpinPanLockedAt: DateTime.now() },
    );
  }

  private async handleMpinReset(
    sbmCustomer: SbmCustomerDetail,
    customer: Customer,
  ): Promise<{ success: boolean; action: { screen: CustomerScreenEnum }; retriesLeft?: number }> {
    if (sbmCustomer.mpinLastResetAt && sbmCustomer.mpinResetCount > 0) {
      const today = DateTime.now().startOf('day');
      const lastResetDate = DateTime.fromMillis(sbmCustomer.mpinLastResetAt.valueOf()).startOf('day');

      if (!today.equals(lastResetDate)) {
        await this.resetMpinDetails(customer.id, 1);
        return { success: true, action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN } };
      }

      if (sbmCustomer.mpinResetCount === 5) {
        await this.lockMpinReset(customer.id);
        throw new UnProcessableException('You have reached max tries for the Day');
      }

      await this.resetMpinDetails(customer.id, sbmCustomer.mpinResetCount + 1);
      return { success: true, action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN } };
    }

    await this.resetMpinDetails(customer.id, 1);
    return { success: true, action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN } };
  }

  private async resetMpinDetails(customerId: number, count: number): Promise<void> {
    await SbmCustomerDetail.updateOneBy(
      { customerId },
      {
        mpinSetup: false,
        biometricEnabled: false,
        mpinRetryCount: 0,
        mpinLastRetryAt: null,
        mpinPanRetryCount: 0,
        mpinPanLastRetryAt: null,
        mpinResetCount: count,
        mpinLastResetAt: DateTime.now(),
      },
    );
  }

  private async lockMpinReset(customerId: number): Promise<void> {
    await SbmCustomerDetail.updateOneBy(
      { customerId },
      {
        mpinSetup: false,
        biometricEnabled: false,
        mpinRetryCount: 0,
        mpinLastRetryAt: null,
        mpinPanRetryCount: 0,
        mpinPanLastRetryAt: null,
        mpinResetCount: 0,
        mpinLastResetAt: null,
        mpinResetLocked: true,
        mpinResetLockedAt: DateTime.now(),
      },
    );
  }

  public async registerBiometric(
    authUser: Mobile,
  ): Promise<{ success: boolean; message?: string; action?: { screen: CustomerScreenEnum; lenderId?: SpenseLender } }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });
    const sbmCustomer = await this.getSbmCustomer(customer.id);

    Event.emit('mixpanel:sim_binding_tracking', {
      customerId: customer.id,
      step: MixPanelEventsEnum.SIM_BINDING_TRACKING,
      eventName: MixPanelEventsEnum.SBM_SIM_BINDING_BIOMETRIC,
    });

    if (!sbmCustomer.simBindingCompleted || !sbmCustomer.simBindingInfo) {
      return {
        success: false,
        message: 'Cannot continue, Sim Binding Not Completed',
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN, lenderId: SpenseLender.SBM },
      };
    }

    if (!sbmCustomer.mpinSetup) {
      return {
        success: false,
        message: 'Cannot continue, M-pin not setup',
        action: { screen: CustomerScreenEnum.MPIN_SETUP_SCREEN },
      };
    }

    if (sbmCustomer.mpinLocked) {
      return {
        success: false,
        message: 'Cannot continue, You are temporarily blocked',
        action: { screen: CustomerScreenEnum.TEMPORARY_BLOCK_SCREEN },
      };
    }

    const updateCustomerDetail = await SbmCustomerDetail.updateOneBy(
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

  public async getCustomerName(authUser: Mobile): Promise<{ name: string }> {
    const customer = await CustomerService.getCustomer({ mobile: authUser });

    return {
      name: customer.fullName,
    };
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
    const sbmCustomer = await this.getSbmCustomer(customer.id);

    if (
      !sbmCustomer.simBindingCompleted ||
      !sbmCustomer.simBindingInfo ||
      Utils.isEmptyObject(sbmCustomer.simBindingInfo)
    ) {
      throw new UnProcessableException('Sim Binding not done');
    }

    const simBindingRequired = await this.checkIfSimBindingRequired(sbmCustomer, simBindingSignature);

    if (simBindingRequired) {
      return {
        isUnlocked: true,
        action: { screen: CustomerScreenEnum.SELECT_SIM_FOR_BINDING_SCREEN, lenderId: SpenseLender.SBM },
      };
    }

    if (!sbmCustomer.mpinSetup) {
      throw new UnProcessableException('Cannot continue, M-pin not setup');
    }

    if (!sbmCustomer.mpinLocked) {
      return {
        isUnlocked: true,
        action: { screen: CustomerScreenEnum.MPIN_SCREEN },
      };
    }

    const unlockTime = sbmCustomer.mpinLockedAt.plus({ hours: 24 });
    const currentTime = DateTime.now();

    if (unlockTime < currentTime) {
      SbmCustomerDetail.updateOneBy({ id: sbmCustomer.id }, { mpinLocked: false });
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

  public async generateSimBindingSignature(data: DeviceInfo): Promise<string> {
    return crypto
      .publicEncrypt(
        {
          key: this.publicKey,
          padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        Buffer.from(JSON.stringify(data)),
      )
      .toString('base64');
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
    sbmCustomerDetail: SbmCustomerDetail,
    simBindingSignature: string,
  ): Promise<boolean> {
    if (!sbmCustomerDetail.cardIssued || !sbmCustomerDetail.simBindingInitiated) {
      return false;
    }

    if (!sbmCustomerDetail.simBindingCompleted) {
      return true;
    }

    return this.verifySimBindingDetailIsInvalid(sbmCustomerDetail, simBindingSignature);
  }

  public async verifySimBindingDetailIsInvalid(
    sbmCustomerDetail: SbmCustomerDetail,
    simBindingSignature: string,
  ): Promise<boolean> {
    const customerCode = await this.getCustomerCode(sbmCustomerDetail);
    if (
      SimBindingExclusionList.includes(customerCode) &&
      sbmCustomerDetail.simBindingCompleted &&
      sbmCustomerDetail.cardIssued
    ) {
      return false;
    }
    if (
      !sbmCustomerDetail.simBindingInfo ||
      Utils.isEmptyObject(sbmCustomerDetail.simBindingInfo) ||
      !sbmCustomerDetail.simBindingInfo.deviceId ||
      !sbmCustomerDetail.simBindingInfo.simIdentifier ||
      !simBindingSignature
    ) {
      return true;
    }

    try {
      const decryptedData = await this.decryptSimBindingSignature(simBindingSignature);
      let status = false;
      if (
        decryptedData.deviceInfo?.deviceId !== sbmCustomerDetail.simBindingInfo.deviceId ||
        decryptedData.deviceInfo?.simIdentifier !== sbmCustomerDetail.simBindingInfo.simIdentifier
      ) {
        status = true;

        MonitoringService.logMetric({
          code: MonitoringCode.SIM_BINDING_TOKEN_CHECK,
          status: status ? 'error' : 'success',
          attributes: {
            customerId: sbmCustomerDetail.customerId,
            customerDeviceId: sbmCustomerDetail?.simBindingInfo?.deviceId,
            decryptedDeviceId: decryptedData.deviceInfo?.deviceId,
          },
        });
      }

      return status;
    } catch (err) {
      MonitoringService.logMetric({
        code: MonitoringCode.SIM_BINDING_TOKEN_CHECK,
        status: 'error',
        attributes: {
          customerId: sbmCustomerDetail.customerId,
          customerDeviceId: sbmCustomerDetail?.simBindingInfo?.deviceId,
          simBindingSignature,
        },
      });
      return true;
    }
  }

  public async unlockAccount(sbmCustomer: SbmCustomerDetail): Promise<void> {
    if (sbmCustomer.mpinLocked) {
      const unlockTime = sbmCustomer.mpinLockedAt.plus({ hours: 24 });
      const currentTime = DateTime.now();

      if (unlockTime < currentTime) {
        await SbmCustomerDetail.validateUpdate(sbmCustomer.id, { mpinLocked: false });
      }
    }

    if (sbmCustomer.mpinResetLocked) {
      const today = DateTime.now().startOf('day');
      const lastLockedDate = DateTime.fromMillis(sbmCustomer.mpinResetLockedAt.valueOf()).startOf('day');
      if (!today.equals(lastLockedDate)) {
        await SbmCustomerDetail.updateOneBy({ id: sbmCustomer.id }, { mpinResetLocked: false });
      }
    }

    if (sbmCustomer.mpinPanLocked) {
      const today = DateTime.now().startOf('day');
      const lastLockedDate = DateTime.fromMillis(sbmCustomer.mpinPanLockedAt.valueOf()).startOf('day');
      if (!today.equals(lastLockedDate)) {
        await SbmCustomerDetail.validateUpdate(sbmCustomer.id, { mpinPanLocked: false });
      }
    }
  }
}

export default new CustomerSimBindingService();
