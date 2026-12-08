import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import Application from '@ioc:Adonis/Core/Application';
import FileCache from 'App/Utils/FileCache';
import _ from 'lodash';
import jwt from 'jsonwebtoken';
import { join } from 'path';

import GetBenefitGroupDetailsApiService, {
  GetBenefitGroupDetailsRequestDataType,
  GetBenefitGroupDetailsResponseDataType,
} from './GetBenefitGroupDetails';
import GetBenefitGroupsApiService, {
  GetBenefitGroupsRequestDataType,
  GetBenefitGroupsResponseDataType,
} from './GetBenefitGroups';
import ThriweRequestResponseLog from 'App/Models/ThriweRequestResponseLog';
import { ThriweStepEnum } from './contract/enum';
import UserRegistrationApiService, {
  UserRegistrationRequestDataType,
  UserRegistrationResponseDataType,
} from './UserRegistration';
import BenefitGroupUserMappingApiService, {
  BenefitGroupUserMappingRequestDataType,
  BenefitGroupUserMappingResponseDataType,
} from './BenefitGroupUserMapping';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';
import { ThriweValuePackResponseType } from './contract/types';
import UserMembershipsApiService, {
  UserMembershipsRequestDataType,
  UserMembershipsResponseDataType,
} from './UserMemberships';
import Utils from 'App/Utils/Utils';
import Event from '@ioc:Adonis/Core/Event';
import { ExternalPartnerNameEnum } from 'App/Queues/ExternalPartnerApiQueue';
import { ThriweErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import { DevValuePackMapping, ProdValuePackMapping } from 'Contracts/constants/ValuePack';

class ThriweApiService {
  public async getAllBenefitGroupsWithDetails(customerId?: number): Promise<ThriweValuePackResponseType[]> {
    let data: ThriweValuePackResponseType[] | null;
    data = await Cache.viaStorage(Utils.cacheStorage()).get(CacheKeyEnum.ALL_VALUE_PACKS_WITH_DETAILS);
    if (!data || !data?.length) {
      data = await this.fetchAllBenefitGroupWithDetails(customerId);
    }

    return _.filter(data, (benefitGroup) => !!benefitGroup.groupCategory);
  }

  public async fetchAllBenefitGroupWithDetails(customerId?: number): Promise<ThriweValuePackResponseType[]> {
    let data = [];
    try {
      const benefitGroupApiResponse = await this.getBenefitGroups(customerId);

      if (benefitGroupApiResponse?.count) {
        const benefitGroups = benefitGroupApiResponse.results;
        for (const benefitGroup of benefitGroups) {
          const benefitGroupConfigApiResponse = await this.getBenefitGroupDetails({
            benefitGroupId: benefitGroup.objectId,
            customerId,
          });
          const nameList = _.split(benefitGroup.name, ' - ');
          const displayNameList = _.split(benefitGroup.displayName, ' - ');

          data.push({
            ...benefitGroup,
            thriweName: benefitGroup.name,
            name: nameList.length > 1 ? _.join(nameList.slice(0, nameList.length - 1), ' - ') : benefitGroup.name,
            displayName:
              displayNameList.length > 1
                ? _.join(displayNameList.slice(0, displayNameList.length - 1), ' - ')
                : benefitGroup.displayName,
            benefitGroupConfig: benefitGroupConfigApiResponse,
            groupId: Utils.removeAnyHtmlTag(benefitGroup.shortDescription),
            variant: Number(Utils.removeAnyHtmlTag(benefitGroup.longDescription)) ?? 0,
            validityType: 'months',
          });
        }
      }
    } catch (error) {
      Event.emit('log-object', {
        error: { code: ThriweErrorCodeEnum.THRIWE_API_FAILED },
        context: 'thriwe',
        message: 'thriwe-error',
      });
      return data;
    }

    const whiteListValuePack = data.filter((benefitGroup) => {
      const valuePackMapping = Utils.isProduction()
        ? ProdValuePackMapping[benefitGroup.objectId]
        : DevValuePackMapping[benefitGroup.objectId];
      return benefitGroup.groupCategory && valuePackMapping?.price;
    });

    if (data.length !== whiteListValuePack.length) {
      Event.emit('log-object', {
        error: { code: ThriweErrorCodeEnum.THRIWE_DATA_MISMATCH },
        context: 'thriwe',
        message: 'thriwe-error',
      });
    }

    data = whiteListValuePack;
    await Cache.tags(CacheKeyEnum.ALL_VALUE_PACKS_WITH_DETAILS).put(
      CacheKeyEnum.ALL_VALUE_PACKS_WITH_DETAILS,
      data,
      CacheDurationEnum.ONE_DAY,
    );

    return data;
  }

  public async getBenefitGroups(customerId?: number): Promise<GetBenefitGroupsResponseDataType | null> {
    const step = ThriweStepEnum.GET_BENEFIT_GROUPS;
    const request: GetBenefitGroupsRequestDataType = {};
    try {
      const getBenefitGroupsService = new GetBenefitGroupsApiService();
      const getBenefitGroupsResponse = await getBenefitGroupsService.call(request);

      const thriweRequestResponseLog = await ThriweRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...getBenefitGroupsResponse,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: thriweRequestResponseLog.response,
        partnerName: ExternalPartnerNameEnum.THRIWE,
        step: step,
        requestResponseLogId: thriweRequestResponseLog.id,
      });

      return getBenefitGroupsResponse.response as GetBenefitGroupsResponseDataType;
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request,
        error,
      });
      return null;
    }
  }

  public async getBenefitGroupDetails({
    benefitGroupId,
    customerId,
  }: {
    benefitGroupId: string;
    customerId?: number;
  }): Promise<GetBenefitGroupDetailsResponseDataType | null> {
    const step = ThriweStepEnum.GET_BENEFIT_GROUP_DETAILS;
    const request: GetBenefitGroupDetailsRequestDataType = { benefitGroupId };
    try {
      const getBenefitGroupDetailsService = new GetBenefitGroupDetailsApiService();
      const getBenefitGroupDetailsResponse = await getBenefitGroupDetailsService.call(request);

      const thriweRequestResponseLog = await ThriweRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        ...getBenefitGroupDetailsResponse,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: thriweRequestResponseLog.response,
        partnerName: ExternalPartnerNameEnum.THRIWE,
        step: step,
        requestResponseLogId: thriweRequestResponseLog.id,
      });

      return getBenefitGroupDetailsResponse.response as GetBenefitGroupDetailsResponseDataType;
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request,
        error,
      });
      return null;
    }
  }

  public async userRegistration(
    customerId: number,
    customerValuePackId: number,
  ): Promise<UserRegistrationResponseDataType | null> {
    const step = ThriweStepEnum.USER_REGISTRATION;
    const request: UserRegistrationRequestDataType = { customerId: String(customerId) };
    try {
      const userRegistrationService = new UserRegistrationApiService();
      const userRegistrationResponse = await userRegistrationService.call(request);

      const thriweRequestResponseLog = await ThriweRequestResponseLog.validateCreate({
        customerId,
        step,
        request,
        customerValuePackId,
        ...userRegistrationResponse,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: thriweRequestResponseLog.response,
        partnerName: ExternalPartnerNameEnum.THRIWE,
        step: step,
        requestResponseLogId: thriweRequestResponseLog.id,
      });

      return userRegistrationResponse.response as UserRegistrationResponseDataType;
    } catch (error) {
      await this.storeError({
        customerId,
        customerValuePackId,
        step,
        request,
        error,
      });
      return null;
    }
  }

  public async benefitGroupUserMapping(
    customerId: number,
    {
      thriweUserId,
      benefitGroupId,
      customerValuePackId,
    }: { thriweUserId: string; benefitGroupId: string; customerValuePackId: number },
  ): Promise<BenefitGroupUserMappingResponseDataType | null> {
    const step = ThriweStepEnum.BENEFIT_GROUP_USER_MAPPING;
    const request: BenefitGroupUserMappingRequestDataType = { userId: thriweUserId, benefitGroupId };
    try {
      const benefitGroupUserMappingService = new BenefitGroupUserMappingApiService();
      const benefitGroupUserMappingResponse = await benefitGroupUserMappingService.call(request);

      const thriweRequestResponseLog = await ThriweRequestResponseLog.validateCreate({
        customerId,
        customerValuePackId,
        step,
        request,
        ...benefitGroupUserMappingResponse,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: thriweRequestResponseLog.response,
        partnerName: ExternalPartnerNameEnum.THRIWE,
        step: step,
        requestResponseLogId: thriweRequestResponseLog.id,
      });

      return benefitGroupUserMappingResponse.response as BenefitGroupUserMappingResponseDataType;
    } catch (error) {
      await this.storeError({
        customerId,
        customerValuePackId,
        step,
        request,
        error,
      });
      return null;
    }
  }

  public async getUserMembershipDetails(
    customerId: number,
    thriweUserId: string,
    customerValuePackId: number,
  ): Promise<UserMembershipsResponseDataType | null> {
    const step = ThriweStepEnum.USER_MEMBERSHIP_DETAILS;
    const request: UserMembershipsRequestDataType = { userId: thriweUserId };
    try {
      const userMembershipDetailService = new UserMembershipsApiService();
      const userMembershipDetailResponse = await userMembershipDetailService.call(request);

      const thriweRequestResponseLog = await ThriweRequestResponseLog.validateCreate({
        customerId,
        customerValuePackId,
        step,
        request,
        ...userMembershipDetailResponse,
      });

      Event.emit('external-partner:api-log', {
        request: request,
        response: thriweRequestResponseLog.response,
        partnerName: ExternalPartnerNameEnum.THRIWE,
        step: step,
        requestResponseLogId: thriweRequestResponseLog.id,
      });

      return userMembershipDetailResponse.response as UserMembershipsResponseDataType;
    } catch (error) {
      await this.storeError({
        customerId,
        customerValuePackId,
        step,
        request,
        error,
      });
      return null;
    }
  }

  private async storeError({
    error,
    customerId,
    customerValuePackId,
    step,
    request,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    customerId?: number;
    customerValuePackId?: number;
    step: ThriweStepEnum;
    request: object;
  }): Promise<void> {
    const message =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.response?.data?.message || error.message || error;

    const thriweRequestResponseLog = await ThriweRequestResponseLog.validateCreate({
      customerId,
      customerValuePackId,
      step,
      request,
      errorDetails: { message },
    });

    this.logThriweError(message);

    Event.emit('external-partner:api-log', {
      request: request,
      response: thriweRequestResponseLog.response,
      partnerName: ExternalPartnerNameEnum.THRIWE,
      step: step,
      requestResponseLogId: thriweRequestResponseLog.id,
    });
  }

  private logThriweError(error?: string): void {
    Event.emit('log-object', {
      error: { code: this.getErrorCode(error) },
      context: 'thriwe',
      message: 'thriwe-error',
    });
  }

  private getErrorCode(error?: string): string {
    for (const [key, errorMessage] of Object.entries(ThriweErrorCodeEnum)) {
      if (error === errorMessage) {
        return key;
      }
    }
    return ThriweErrorCodeEnum.THRIWE_API_FAILED;
  }

  public async generateJWTToken(customerId: string, benefitGroupIds: string[]): Promise<string | null> {
    const payload = {
      customerId,
      benefitGroupIds,
    };

    const privateKey = await FileCache.read(join(this.certificatePath, 'credilio-thriwe-private.txt'), 'utf8');

    const issuer = 'Credilio';
    const subject = 'dummyemail@credilio.in';
    const audience = this.apiBaseUrl;

    // SIGNING OPTIONS
    const signOptions: jwt.SignOptions = {
      issuer,
      subject,
      audience,
      expiresIn: '180 days',
      algorithm: 'RS256',
    };

    const token = jwt.sign(payload, privateKey, signOptions);

    return token;
  }

  private get certificatePath(): string {
    return join(Application.appRoot, '/certificates/thriwe');
  }

  private get apiBaseUrl(): string {
    return Utils.isProduction()
      ? 'https://credilio.thriwe.com/dashboard'
      : 'https://stag-credilio.thriwe.com/dashboard';
  }

  public get dashboardBaseUrl(): string {
    return `${this.apiBaseUrl}?token=`;
  }
}

export default new ThriweApiService();
