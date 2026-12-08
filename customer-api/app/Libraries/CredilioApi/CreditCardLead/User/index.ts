import _ from 'lodash';
import Base from '../../Base';
import { CredilioApiResponseType } from '../../contracts/types/core';
import Validator from './Validator';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';

export type NewUserRequestType = {
  mobile: number;
  pan: string;
  fullName: string;
  lastName: string;
  code: string;
  isFiltered: boolean;
  utmApplyFor?: string;
  utmOrgCode?: string;
  isSourceNovio: boolean;
};

export type NewUserResponseDataType = Partial<{
  redirectUrl: string;
  userId: number;
  nextScreen: CustomerScreenEnum;
  existingPan: string;
  existingMobile: number;
}>;

export type NewUserResponseType = CredilioApiResponseType<NewUserResponseDataType>;

export default class NewUserService extends Base<NewUserRequestType, NewUserResponseType> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'v1/cc/user/create-update';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public processResponseBeforeTranspose(data: Record<string, any>): Record<string, any> {
    if (data?.result?.message) {
      const message = data.result.message;
      const payload = _.omit(data, 'result');
      return {
        ...payload,
        message,
      };
    }

    return data;
  }
}
