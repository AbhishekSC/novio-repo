import FixeraRequestResponseLog from 'App/Models/FixeraRequestResponseLog';
import CreateFixeraUser, { CreateUserRequestDataType } from './CreateUser';
import { FixeraStepEnum } from './contracts';
import Mobile from 'App/Models/Mobile';
import _ from 'lodash';
import GenerateAuthToken from './GenerateAuthToken';

enum FixeraStatusEnum {
  SUCCESS = 'SUCCESS',
  TECHNICAL_ERROR = 'TECHNICAL_ERROR',
}

class FixeraService {
  public async createFixeraCustomer(mobile: Mobile): Promise<{ userId: string } | null> {
    const payload: CreateUserRequestDataType = {
      mobile: `91${mobile.mobile.toString()}`,
    };

    try {
      const createFixeraUser = new CreateFixeraUser();
      const createFixeraUserResponse = await createFixeraUser.call(payload);

      await FixeraRequestResponseLog.create({
        step: FixeraStepEnum.CREATE_USER,
        customerId: mobile.customerId,
        request: payload,
        ...createFixeraUserResponse,
      });

      if (createFixeraUserResponse.response?.fixeraUserId) {
        return { userId: createFixeraUserResponse.response.fixeraUserId };
      } else {
        throw FixeraStatusEnum.TECHNICAL_ERROR;
      }
    } catch (error) {
      await this.storeError({
        step: FixeraStepEnum.CREATE_USER,
        customerId: mobile.customerId,
        error,
        request: payload,
      });
      return null;
    }
  }

  public async generateAuthToken(mobile: Mobile): Promise<{ token: string } | null> {
    const payload: CreateUserRequestDataType = {
      mobile: `91${mobile.mobile.toString()}`,
    };

    try {
      const generateAuthToken = new GenerateAuthToken();
      const generateAuthTokenResponse = await generateAuthToken.call(payload);

      await FixeraRequestResponseLog.create({
        step: FixeraStepEnum.GENERATE_TOKEN,
        customerId: mobile.customerId,
        request: payload,
        ...generateAuthTokenResponse,
      });

      if (generateAuthTokenResponse.response?.token) {
        return { token: generateAuthTokenResponse.response.token };
      } else {
        throw FixeraStatusEnum.TECHNICAL_ERROR;
      }
    } catch (error) {
      await this.storeError({
        step: FixeraStepEnum.GENERATE_TOKEN,
        customerId: mobile.customerId,
        error,
        request: payload,
      });
      return null;
    }
  }

  private async storeError({
    error,
    step,
    customerId,
    request,
  }: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
    step: FixeraStepEnum;
    customerId?: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request: any;
  }): Promise<void> {
    const message =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await FixeraRequestResponseLog.validateCreate({
      customerId,
      step,
      errorDetails: { message },
      response: error,
      request,
    });
  }
}

export default new FixeraService();
