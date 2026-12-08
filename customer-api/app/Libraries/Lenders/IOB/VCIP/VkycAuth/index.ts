import Base from '../Base';
import Validator from './Validator';

export type VkycAuthRequestDataType = {
  token: string;
  referenceNo: string;
};

type VkycAuthApiRequestDataType = VkycAuthRequestDataType;

export type VkycAuthResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  token: string;
  encryptedUrl: string;
};

type VkycAuthApiResponseDataType = {
  status: string;
  responseCode: string;
  responseMessage: string;
  token: string;
  encryptedUrl: string;
};

export default class VkycAuthService extends Base<
  VkycAuthRequestDataType,
  VkycAuthApiRequestDataType,
  VkycAuthApiResponseDataType,
  VkycAuthResponseDataType
> {
  constructor() {
    super(Validator);
  }

  public get serviceEndpoint(): string {
    return 'vkycauth/v1';
  }

  public requestKeyMap(): Record<keyof VkycAuthRequestDataType, keyof VkycAuthApiRequestDataType> {
    return {
      token: 'token',
      referenceNo: 'referenceNo',
    };
  }

  public responseKeyMap(): Record<keyof VkycAuthApiResponseDataType, keyof VkycAuthResponseDataType> {
    return {
      status: 'status',
      responseCode: 'responseCode',
      responseMessage: 'responseMessage',
      token: 'token',
      encryptedUrl: 'encryptedUrl',
    };
  }
}
