import EquenceWebhookLog from 'App/Models/EquenceWebhookLog';
import EquenceCallbackResponseValidator from 'App/Validators/Requests/EquenceCallbackResponseValidator';
import { SimBindingServiceProviderEnum } from 'Contracts/enums/Sms';
import { EquenceSimBindingCallbackApiResponseType } from 'Contracts/types/Equence';
import { validator } from '@ioc:Adonis/Core/Validator';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { DateTime } from 'luxon';
import MonitoringService from './MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { SimBindingStatusEnum } from 'Contracts/enums/SimBinding';
import SmsProviderSimBindingWebhook from 'App/Models/SmsProviderSimBindingWebhook';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import Event from '@ioc:Adonis/Core/Event';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';

class EquenceWebhookService {
  public async callback(
    callbackResponse: EquenceSimBindingCallbackApiResponseType,
  ): Promise<{ success: boolean; message?: string }> {
    const equenceWebhookLog = await EquenceWebhookLog.create({
      response: callbackResponse,
    });

    let mobile = callbackResponse.MobileNo;
    const hash = callbackResponse.Message;
    const serviceProvider = SimBindingServiceProviderEnum.EQUENCE;

    if (mobile.length > 10) {
      mobile = mobile.slice(-10);
    }

    if (hash.startsWith('DCB')) {
      return this.handleDcbCallback(mobile, hash, serviceProvider, equenceWebhookLog);
    } else if (hash.startsWith('SBM')) {
      return this.handleSbmCallback(mobile, hash, serviceProvider, equenceWebhookLog);
    }

    return { success: false, message: 'Invalid hash' };
  }

  public async handleSbmCallback(
    mobile: string,
    hash: string,
    serviceProvider: SimBindingServiceProviderEnum,
    equenceWebhookLog: EquenceWebhookLog,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      await validator.validate(
        new EquenceCallbackResponseValidator({
          mobile: Number(mobile),
          hash,
        }),
      );

      const [sbmCustomerByMobile, sbmCustomerByHash] = await Promise.all([
        SbmCustomerDetail.findOneBy({ mobile: Number(mobile) }),
        SbmCustomerDetail.findOneBy({ simBindingHash: hash }),
      ]);

      if (!sbmCustomerByMobile) {
        await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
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
        await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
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

        await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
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

      await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, { processed: true, processedAt: DateTime.local() });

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
      await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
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
    equenceWebhookLog: EquenceWebhookLog,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      await validator.validate(
        new EquenceCallbackResponseValidator({
          mobile: Number(mobile),
          hash,
        }),
      );

      const [dcbCustomerByMobile, dcbCustomerByHash] = await Promise.all([
        DcbCustomerDetail.findOneBy({ mobile: Number(mobile) }),
        DcbCustomerDetail.findOneBy({ simBindingHash: hash }),
      ]);

      if (!dcbCustomerByMobile) {
        await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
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
        await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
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

        await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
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

      await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, { processed: true, processedAt: DateTime.local() });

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
      await EquenceWebhookLog.validateUpdate(equenceWebhookLog.id, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      return { success: false, message: 'Error in saving response' };
    }
  }
}

export default new EquenceWebhookService();
