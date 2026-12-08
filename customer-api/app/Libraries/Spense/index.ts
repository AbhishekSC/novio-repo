import Env from '@ioc:Adonis/Core/Env';
import _ from 'lodash';
import Customer from 'App/Models/Customer';
import GenerateTokenService, { GenerateTokenRequestDataType, GenerateTokenResponseDataType } from './GenerateToken';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { SpenseModuleEnum } from 'Contracts/enums/SbmSpense';
import DeviceSimBindingService, {
  DeviceSimBindingRequestDataType,
  DeviceSimBindingResponseDataType,
} from './DeviceSimBinding';
import { SpenseStepEnum } from './contract/enums';
import CustomerSpenseService from 'App/Services/CustomerSpenseService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import MonitoringService from 'App/Services/MonitoringService';
import { RewardCoins, RewardsCoinsRequestDataType, RewardsCoinsResponseDataType } from './RewardCoins';
import { RewardsBurn, RewardsBurnRequestDataType, RewardsBurnResponseDataType } from './RewardsBurn';
import UserRetentionService, { UserRetentionRequestDataType, UserRetentionResponseDataType } from './RetainUser';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import RewardsTransaction from 'App/Models/RewardsTransaction';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';

const SpenseApiCodeMappings = {
  [SpenseStepEnum.GENERATE_TOKEN]: MonitoringCode.SPENSE_GENERATE_TOKEN,
  [SpenseStepEnum.DEVICE_SIM_BINDING]: MonitoringCode.SPENSE_DEVICE_SIM_BINDING,
  [SpenseStepEnum.FETCH_SBM_REWARD_COINS_COUNT]: MonitoringCode.SPENSE_FETCH_SBM_REWARD_COINS_COUNT,
  [SpenseStepEnum.FETCH_SBM_REWARD_COINS]: MonitoringCode.SPENSE_FETCH_SBM_REWARD_COINS,
  [SpenseStepEnum.REDEEM_SBM_REWARD_COINS]: MonitoringCode.SPENSE_REDEEM_SBM_REWARD_COINS,
  [SpenseStepEnum.SPENSE_USER_RETENTION]: MonitoringCode.SPENSE_USER_RETENTION,
  [SpenseStepEnum.VISA_PREVIEW_OUTSTANDING]: MonitoringCode.SBM_VISA2RUPAY_PREVIEW_OUTSTANDING,
};

export enum SpenseStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

export enum WebSourceEnum {
  NOVIO_IN = 'novio.in',
  CREDILIO_IN = 'credilio.in',
}

class SpenseService {
  public async generateToken({
    customer,
    email,
    moduleType,
    journeyType,
    cardId,
    webSource,
  }: {
    customer: Customer;
    email: string;
    moduleType: SpenseModuleEnum;
    journeyType: SpenseJourneyTypeEnum;
    cardId?: string;
    webSource?: string;
  }): Promise<{ status: ResponseStatusEnum; response?: GenerateTokenResponseDataType; redirectUrl?: string }> {
    const sbmLeadDetails = await SbmCustomerDetail.findOneBy({ customerId: customer.id });
    if (!sbmLeadDetails) {
      throw new UnProcessableException('SBM lead not found');
    }

    const generateTokenRequest: GenerateTokenRequestDataType = {
      mobile: String(sbmLeadDetails.mobile),
      sbmEmail: email,
      customerCode: customer.code,
      module: CustomerSpenseService.getSpenseUrl(moduleType, cardId),
      journeyType,
      // for web and headless, do not pass redirect url
      ...(journeyType === SpenseJourneyTypeEnum.WEB
        ? {
            redirectUrl: this.webRedirectUrl(webSource).replace(
              'CREDILIO_LEAD_ID',
              String(sbmLeadDetails.credilioLeadId),
            ),
          }
        : {}),
    };
    const step = SpenseStepEnum.GENERATE_TOKEN;

    try {
      const generateTokenService = new GenerateTokenService();
      const generateTokenResponse = await generateTokenService.call(generateTokenRequest);

      if (generateTokenResponse.response?.type === 'error') {
        throw new UnProcessableException(generateTokenResponse.response.message as string);
      }

      await SpenseRequestResponseLog.validateCreate({
        customerId: customer.id,
        step,
        module: moduleType,
        request: {
          phone: generateTokenRequest.mobile,
          email: generateTokenRequest.sbmEmail,
          customerId: generateTokenRequest.customerCode,
        },
        ...generateTokenResponse,
      });
      const code = this.getSpenseApiCode(step);
      const isSuccessResponse = !!generateTokenResponse?.response?.token;

      MonitoringService.logMetric({
        code,
        responseTime: generateTokenResponse.responseTime,
        status: isSuccessResponse ? 'success' : 'error',
        payload: generateTokenRequest,
        ...(isSuccessResponse
          ? {}
          : { error: generateTokenResponse.response, errorDetails: generateTokenResponse.response }),
        response: generateTokenResponse.response,
      });

      return {
        status: ResponseStatusEnum.SUCCESS,
        response: generateTokenResponse.response as GenerateTokenResponseDataType,
        redirectUrl: generateTokenService.redirectUrl,
      };
    } catch (error) {
      await this.storeError({
        customerId: customer.id,
        step,
        module: moduleType,
        request: {
          phone: generateTokenRequest.mobile,
          email: generateTokenRequest.sbmEmail,
          customerId: generateTokenRequest.customerCode,
        },
        error,
      });
      return {
        status: ResponseStatusEnum.FAILED,
      };
    }
  }

  public async deviceSimBinding(
    customerId: number,
    requestData: DeviceSimBindingRequestDataType,
  ): Promise<{
    status: ResponseStatusEnum;
    response?: DeviceSimBindingResponseDataType;
  }> {
    const request = requestData;
    const step = SpenseStepEnum.DEVICE_SIM_BINDING;

    try {
      const deviceSimBindingService = new DeviceSimBindingService();
      const deviceSimBindingResponse = await deviceSimBindingService.call(requestData);

      if (deviceSimBindingResponse.response?.type === 'error') {
        throw new UnProcessableException(deviceSimBindingResponse.response.message as string);
      }

      await SpenseRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...deviceSimBindingResponse,
      });

      const code = this.getSpenseApiCode(step);
      const isSuccessResponse = deviceSimBindingResponse?.response?.type === 'success';

      MonitoringService.logMetric({
        code,
        responseTime: deviceSimBindingResponse.responseTime,
        status: isSuccessResponse ? 'success' : 'error',
        payload: requestData,
        ...(isSuccessResponse
          ? {}
          : { error: deviceSimBindingResponse.response, errorDetails: deviceSimBindingResponse.response }),
        response: deviceSimBindingResponse.response,
      });

      return {
        status: ResponseStatusEnum.SUCCESS,
        response: deviceSimBindingResponse.response as DeviceSimBindingResponseDataType,
      };
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request,
        error,
      });

      return {
        status: ResponseStatusEnum.FAILED,
      };
    }
  }

  private getSpenseApiCode(step: SpenseStepEnum): MonitoringCode {
    return SpenseApiCodeMappings[step];
  }

  public async getSbmRewardsCoins({
    request,
    sbmRewardsQueueLogId,
    step,
  }: {
    request: RewardsCoinsRequestDataType;
    sbmRewardsQueueLogId?: number;
    step?: SpenseStepEnum;
  }): Promise<{ response?: Partial<RewardsCoinsResponseDataType>; status: SpenseStatusEnum }> {
    step = step ?? SpenseStepEnum.FETCH_SBM_REWARD_COINS;
    try {
      const rewardsCoins = new RewardCoins();
      const sbmRewardsResponse = await rewardsCoins.call(request);
      await SpenseRequestResponseLog.validateCreate({
        step,
        request,
        sbmRewardsQueueLogId,
        ...sbmRewardsResponse,
        responseTime: sbmRewardsResponse.responseTime,
      });
      if (sbmRewardsResponse.response?.status?.toLowerCase() === 'success') {
        MonitoringService.logMetric({
          code: this.getSpenseApiCode(step),
          responseTime: sbmRewardsResponse.responseTime,
          status: 'success',
          payload: request,
          response: sbmRewardsResponse.response,
        });
        return { response: sbmRewardsResponse.response, status: SpenseStatusEnum.SUCCESS };
      }
      MonitoringService.logMetric({
        code: this.getSpenseApiCode(step),
        responseTime: sbmRewardsResponse.responseTime,
        status: 'error',
        payload: request,
        error: sbmRewardsResponse.response,
        response: sbmRewardsResponse.response,
      });
      return { status: SpenseStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step,
        request,
        error,
        sbmRewardsQueueLogId,
      });
      return { status: SpenseStatusEnum.TECHNICAL_ERROR };
    }
  }

  public async sbmRewardsBurn({
    customer,
    redeemedCoins,
    rewardTransaction,
  }: {
    customer: Customer;
    redeemedCoins: number;
    // Widened from RewardsTransaction (the model) since this only ever reads
    // .id/.createdAt — the caller for migrated voucher-purchase burns no
    // longer has a local RewardsTransaction row to pass, only these fields
    // carried over from novio-reward-service's usage-sync-back event.
    rewardTransaction: Pick<RewardsTransaction, 'id' | 'createdAt'>;
  }): Promise<{ status: SpenseStatusEnum; response?: Partial<RewardsBurnResponseDataType> }> {
    const step = SpenseStepEnum.REDEEM_SBM_REWARD_COINS;
    const request: RewardsBurnRequestDataType = {
      burnList: [{ mobile_number: customer.mobile?.mobile?.toString(), reward_burn: redeemedCoins }],
      burnDate: rewardTransaction.createdAt.toFormat('yyyy-MM-dd HH:mm:ss'),
    };

    try {
      const rewardsBurn = new RewardsBurn();
      const rewardsBurnResponse = await rewardsBurn.call(request);

      await SpenseRequestResponseLog.validateCreate({
        step,
        request,
        customerId: customer.id,
        rewardsTransactionId: rewardTransaction.id,
        ...rewardsBurnResponse,
        responseTime: rewardsBurnResponse.responseTime,
      });

      if (rewardsBurnResponse.response?.successCount) {
        MonitoringService.logMetric({
          code: this.getSpenseApiCode(step),
          responseTime: rewardsBurnResponse.responseTime,
          status: 'success',
          payload: request,
          response: rewardsBurnResponse.response,
        });

        return { status: SpenseStatusEnum.SUCCESS, response: rewardsBurnResponse.response };
      }

      MonitoringService.logMetric({
        code: this.getSpenseApiCode(step),
        responseTime: rewardsBurnResponse.responseTime,
        status: 'error',
        payload: request,
        error: rewardsBurnResponse.response,
        response: rewardsBurnResponse.response,
      });
      return { status: SpenseStatusEnum.TECHNICAL_ERROR };
    } catch (error) {
      await this.storeError({
        step,
        request,
        error,
        customerId: customer.id,
        rewardsTransactionId: rewardTransaction.id,
      });
      return { status: SpenseStatusEnum.TECHNICAL_ERROR };
    }
  }

  private async storeError({
    error,
    customerId,
    step,
    module,
    request,
    rewardsTransactionId,
    sbmRewardsQueueLogId,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    customerId?: number;
    module?: SpenseModuleEnum;
    step: SpenseStepEnum;
    request: Record<string, unknown>;
    rewardsTransactionId?: number;
    sbmRewardsQueueLogId?: number;
  }): Promise<void> {
    const message = error?.response?.data
      ? error.response?.data
      : error.messages && _.isObject(error.messages)
      ? Object.entries(error.messages)
          .map((msg) => msg.join(' - '))
          .join(',')
      : error.messages || error.response?.data?.message || error.message || error;

    const code = this.getSpenseApiCode(step);
    MonitoringService.logMetric({
      code,
      status: 'error',
      payload: request,
      error,
      response: { error: message },
    });

    await SpenseRequestResponseLog.validateCreate({
      customerId,
      step,
      module,
      request,
      errorDetails: { error: message },
      rewardsTransactionId,
      sbmRewardsQueueLogId,
    });
  }

  public webRedirectUrl(webSource?: string): string {
    const baseUrl =
      webSource === WebSourceEnum.NOVIO_IN
        ? Env.get('NOVIO_IN_BASE_URL')
        : `${Env.get('CREDILIO_CUSTOMER_BASE_URL')}/v2`;
    return `${baseUrl}/credit-card/sbm/redirecting/check-status/CREDILIO_LEAD_ID`;
  }

  public async userRetention(
    customerId: number,
    requestData: UserRetentionRequestDataType,
  ): Promise<{
    status: ResponseStatusEnum;
    response?: UserRetentionResponseDataType;
  }> {
    const step = SpenseStepEnum.SPENSE_USER_RETENTION;
    let userRetentionResponse;
    try {
      const userRetentionService = new UserRetentionService();

      userRetentionResponse = await userRetentionService.call(requestData);

      if (userRetentionResponse.response?.type === 'error') {
        throw new UnProcessableException(userRetentionResponse.response.message as string);
      }

      const code = this.getSpenseApiCode(step);
      const isSuccessResponse = userRetentionResponse?.response?.type === 'success';

      await SpenseRequestResponseLog.validateCreate({
        customerId,
        step,
        request: requestData,
        ...userRetentionResponse,
        status: isSuccessResponse ? ResponseStatusEnum.SUCCESS : ResponseStatusEnum.FAILED,
      });

      MonitoringService.logMetric({
        code,
        responseTime: userRetentionResponse.responseTime,
        status: isSuccessResponse ? 'success' : 'error',
        payload: requestData,
        ...(isSuccessResponse
          ? {}
          : { error: userRetentionResponse.response, errorDetails: userRetentionResponse.response }),
        response: userRetentionResponse.response,
      });

      return {
        status: ResponseStatusEnum.SUCCESS,
        response: userRetentionResponse.response as UserRetentionResponseDataType,
      };
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request: requestData,
        error,
      });

      return {
        status: ResponseStatusEnum.FAILED,
        response: userRetentionResponse?.response as UserRetentionResponseDataType,
      };
    }
  }
}

export default new SpenseService();
