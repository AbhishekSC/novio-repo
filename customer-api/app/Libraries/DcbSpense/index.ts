import Customer from 'App/Models/Customer';
import Env from '@ioc:Adonis/Core/Env';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { DcbSpenseStepEnum } from 'Contracts/enums/DcbSpense';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import DcbGenerateToken, { GenerateTokenRequestDataType, GenerateTokenResponseType } from './GenerateToken';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbRequestResponseLog from 'App/Models/DcbRequestResponseLog';
import CustomerDevice from 'App/Models/CustomerDevice';
import { DateTime } from 'luxon';
import DcbPreCheck, { PreCheckRequestDataType, PreCheckResponseType } from './PreCheck';
import Utils from 'App/Utils/Utils';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import { RsaKey, RsaKeyResponseDataType } from './RSAKey';
import DeviceSimBindingService, {
  DeviceSimBindingRequestDataType,
  DeviceSimBindingResponseDataType,
} from './DeviceSimBinding';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import { ResponseStatusEnum } from 'Contracts/enums/Core';

export const DcbSpenseMonitoringMapping = {
  [DcbSpenseStepEnum.PRE_CHECK_ELIGIBILITY]: MonitoringCode.DCB_SPENSE_PRE_CHECK_ELIGIBILITY,
  [DcbSpenseStepEnum.GENERATE_TOKEN]: MonitoringCode.DCB_SPENSE_GENERATE_TOKEN,
  [DcbSpenseStepEnum.DEVICE_SIM_BINDING]: MonitoringCode.DCB_SPENSE_DEVICE_SIM_BINDING,
  [DcbSpenseStepEnum.RSA_KEYS]: MonitoringCode.DCB_SPENSE_RSA_KEYS,
};

export enum DcbSpenseStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

export enum DcbWebSourceEnum {
  NOVIO_IN = 'novio.in',
  CREDILIO_IN = 'credilio.in',
}

class DcbSpenseService {
  public getDcbSpenseApiCode(code: DcbSpenseStepEnum): MonitoringCode {
    return DcbSpenseMonitoringMapping[code];
  }

  public webRedirectUrl(webSource?: string): string {
    const baseUrl =
      webSource === DcbWebSourceEnum.NOVIO_IN
        ? Env.get('NOVIO_IN_BASE_URL')
        : `${Env.get('CREDILIO_CUSTOMER_BASE_URL')}/v2`;
    return `${baseUrl}/credit-card/dcb/redirecting/check-status/CREDILIO_LEAD_ID`;
  }

  public async checkEligibility(
    customer: Customer,
    data: {
      email: string;
      pan: string;
      dob: DateTime;
      name: string;
      termsAndConditionDate: DateTime;
    },
  ): Promise<{ status: ResponseStatusEnum; response?: PreCheckResponseType }> {
    const mobile = customer.mobile?.mobile;
    if (!mobile) {
      throw new UnProcessableException('Mobile not found');
    }

    const customerDevice = await CustomerDevice.findOneBy({ customerId: customer.id });
    if (!customerDevice) {
      throw new UnProcessableException('Device not found');
    }

    const step = DcbSpenseStepEnum.PRE_CHECK_ELIGIBILITY;

    const consentData = {
      value: true,
      type: 'consent',
      timestamp: data.termsAndConditionDate.toFormat('yyyy-MM-dd HH:mm:ss'),
      ip_address: customerDevice?.deviceInfo?.ip,
      device_uuid: customerDevice.deviceId,
    };
    const requestPayload: PreCheckRequestDataType = {
      phone: {
        phone: `+91${mobile}`,
        validated_at: customer.createdAt.toFormat('yyyy-MM-dd HH:mm:ss'),
      },
      device: {
        device_uuid: customerDevice.deviceId,
        phone_country_code: '+91',
        phone: `+91${mobile}`,
        email: data.email,
        ip: customerDevice?.deviceInfo.ip,
        manufacturer: customerDevice.deviceInfo.manufacturer || 'Google',
        model: customerDevice.deviceInfo?.model || '',
        os: customerDevice.deviceInfo?.os || '',
        app_version: customerDevice.deviceInfo?.appVersion || '',
        os_version: String(customerDevice.deviceInfo?.osVersion) || '14',
      },
      pan: {
        pan: data.pan,
        dob: data.dob.toFormat('yyyy-MM-dd'),
        name: data.name,
      },
      email: {
        email: data.email,
        validated_at: DateTime.now().toFormat('yyyy-MM-dd HH:mm:ss'),
      },
      consent: [
        {
          name: 'pan',
          ...consentData,
        },
        {
          name: 'ckyc',
          ...consentData,
        },
        {
          name: 'kyc_storage',
          ...consentData,
        },
        {
          name: 'partner_consent',
          ...consentData,
        },
      ],
    };

    try {
      const dcbPreCheck = new DcbPreCheck();

      const authToken = dcbPreCheck.jwtToken({
        phone: `${mobile}`,
        email: data.email,
      });
      const hrStart = process.hrtime.bigint();
      const checkEligibilityResponse = await dcbPreCheck.call(requestPayload, customer.id, authToken);
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await DcbRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request: requestPayload,
        ...checkEligibilityResponse,
      });

      const isSuccessResponse = checkEligibilityResponse?.response?.type === 'success';

      MonitoringService.logMetric({
        code: this.getDcbSpenseApiCode(step),
        responseTime,
        status: isSuccessResponse ? 'success' : 'error',
        ...(isSuccessResponse
          ? {}
          : {
              error: {
                message: checkEligibilityResponse?.response?.message,
                code: checkEligibilityResponse?.response?.code,
              },
            }),
        response: checkEligibilityResponse?.response,
      });

      if (!checkEligibilityResponse.response) {
        return { status: ResponseStatusEnum.FAILED };
      }

      return {
        status: ResponseStatusEnum.SUCCESS,
        response: checkEligibilityResponse.response as PreCheckResponseType,
      };
    } catch (error) {
      await this.storeError({
        customerId: customer.id,
        step,
        request: requestPayload,
        error,
      });
      return {
        status: ResponseStatusEnum.FAILED,
        response: error?.response?.data || {},
      };
    }
  }

  public async generateToken({
    customer,
    email,
    journeyType,
    webSource,
    fdAmount,
  }: {
    customer: Customer;
    email: string;
    journeyType: SpenseJourneyTypeEnum;
    webSource?: string;
    fdAmount?: number;
  }): Promise<{ status: ResponseStatusEnum; response?: GenerateTokenResponseType }> {
    const step = DcbSpenseStepEnum.GENERATE_TOKEN;

    const dcbCustomerDetail = await DcbCustomerDetail.findOneBy({ customerId: customer.id });
    if (!dcbCustomerDetail) {
      throw new UnProcessableException('Cannot continue, you have not applied for Dcb');
    }

    let amount = '5000';
    if (dcbCustomerDetail.meta?.fdAmount) {
      amount = dcbCustomerDetail.meta?.fdAmount;
    }
    if (fdAmount) {
      amount = String(fdAmount);
    }

    const generateTokenRequest: GenerateTokenRequestDataType = {
      prospectId: dcbCustomerDetail.dcbSpenseUserId,
      ...(journeyType === SpenseJourneyTypeEnum.WEB
        ? {
            redirectUrl: this.webRedirectUrl(webSource).replace(
              'CREDILIO_LEAD_ID',
              String(dcbCustomerDetail.credilioLeadId),
            ),
          }
        : {}),
      attributes: {
        customerId: customer.code,
        amount,
        journeyType,
      },
    };
    try {
      const generateTokenService = new DcbGenerateToken();
      const authToken = generateTokenService.jwtToken({ phone: `${dcbCustomerDetail.mobile}`, email });
      const hrStart = process.hrtime.bigint();
      const generateTokenResponse = await generateTokenService.call(generateTokenRequest, customer.id, authToken);
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await DcbRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        request: generateTokenRequest,
        ...generateTokenResponse,
      });

      const isSuccessResponse = !!generateTokenResponse?.response?.token;

      MonitoringService.logMetric({
        code: this.getDcbSpenseApiCode(step),
        responseTime,
        status: isSuccessResponse ? 'success' : 'error',
      });

      if (!generateTokenResponse.response) {
        return { status: ResponseStatusEnum.FAILED };
      }

      return {
        status: ResponseStatusEnum.SUCCESS,
        response: generateTokenResponse.response as GenerateTokenResponseType,
      };
    } catch (error) {
      await this.storeError({
        customerId: customer.id,
        step,
        request: generateTokenRequest,
        error,
      });
      return {
        status: ResponseStatusEnum.FAILED,
      };
    }
  }

  public async getRsaKey(customerId: number): Promise<{ kid: string; public: string; expiry: string } | boolean> {
    let cacheRsaKey = await Cache.get(CacheKeyEnum.DCB_RSA_KEY);
    if (!cacheRsaKey) {
      const rsaKey = await this.RsaKey(customerId);
      if (rsaKey.status === ResponseStatusEnum.FAILED) {
        throw new UnProcessableException('RSA key not found');
      }
      if (rsaKey.response) {
        await Cache.tags(CacheKeyEnum.EDENRED_AUTH_TOKEN).put(
          CacheKeyEnum.DCB_RSA_KEY,
          rsaKey.response,
          CacheDurationEnum.SIX_DAYS,
        );
      }
      cacheRsaKey = rsaKey.response;
    }

    const keys = cacheRsaKey;
    for (const kid in keys) {
      if (new Date(keys[kid].expiry) > new Date()) {
        return keys[kid];
      }
    }
    return false;
  }

  public async RsaKey(customerId: number): Promise<{ status: ResponseStatusEnum; response?: RsaKeyResponseDataType }> {
    const step = DcbSpenseStepEnum.RSA_KEYS;
    try {
      const rsaKey = new RsaKey();
      const rsaKeyResponse = await rsaKey.call();
      const response = rsaKeyResponse.data;

      await DcbRequestResponseLog.validateCreate({
        customerId,
        step,
        request: {},
        response,
        responseRaw: JSON.stringify(response),
      });
      if (response) {
        return {
          status: ResponseStatusEnum.SUCCESS,
          response: response as RsaKeyResponseDataType,
        };
      }
      return {
        status: ResponseStatusEnum.FAILED,
      };
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request: {},
        error,
      });
      return {
        status: ResponseStatusEnum.FAILED,
      };
    }
  }

  public async deviceSimBinding(
    dcbCustomerDetail: DcbCustomerDetail,
    requestData: DeviceSimBindingRequestDataType,
  ): Promise<{
    status: ResponseStatusEnum;
    response?: DeviceSimBindingResponseDataType;
  }> {
    const request = requestData;
    const step = DcbSpenseStepEnum.DEVICE_SIM_BINDING;

    try {
      const deviceSimBindingService = new DeviceSimBindingService();
      const authToken = deviceSimBindingService.jwtToken({
        phone: `${dcbCustomerDetail.mobile}`,
        email: dcbCustomerDetail.email,
      });

      const hrStart = process.hrtime.bigint();
      const deviceSimBindingResponse = await deviceSimBindingService.call(
        requestData,
        dcbCustomerDetail.customerId,
        authToken,
      );
      const hrEnd = process.hrtime.bigint();
      const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

      await DcbRequestResponseLog.validateCreate({
        customerId: dcbCustomerDetail.customerId,
        step,
        request,
        ...deviceSimBindingResponse,
        responseTime,
      });

      const isSuccessResponse = deviceSimBindingResponse?.response?.type === 'success';

      MonitoringService.logMetric({
        code: this.getDcbSpenseApiCode(step),
        responseTime,
        status: isSuccessResponse ? 'success' : 'error',
        ...(isSuccessResponse
          ? {}
          : {
              error: {
                message: deviceSimBindingResponse?.response?.message,
                code: deviceSimBindingResponse?.response?.code,
              },
            }),
        response: deviceSimBindingResponse?.response,
      });

      if (!deviceSimBindingResponse.response) {
        return { status: ResponseStatusEnum.FAILED };
      }

      return {
        status: ResponseStatusEnum.SUCCESS,
        response: deviceSimBindingResponse.response as DeviceSimBindingResponseDataType,
      };
    } catch (error) {
      await this.storeError({
        customerId: dcbCustomerDetail.customerId,
        step,
        request,
        error,
      });

      return {
        status: ResponseStatusEnum.FAILED,
      };
    }
  }

  private async storeError({
    error,
    customerId,
    step,
    request,
  }: {
    error: Record<string, unknown>;
    customerId?: number;
    step: DcbSpenseStepEnum;
    request: object;
  }): Promise<void> {
    await DcbRequestResponseLog.validateCreate({
      customerId,
      step,
      request,
      errorDetails: Utils.collectionToString(error),
    });
    MonitoringService.logMetric({ code: this.getDcbSpenseApiCode(step), status: 'error', error });
  }
}

export default new DcbSpenseService();
