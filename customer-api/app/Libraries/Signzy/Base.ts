import axios from 'axios';
import Env from '@ioc:Adonis/Core/Env';
import InternalException from 'App/Exceptions/InternalException';
import Utils from 'App/Utils/Utils';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';
import { CacheDurationEnum, CacheKeyEnum } from 'Contracts/enums/Cache';

export interface SignzySuccessResponseVersion1 {
  id: string;
  task: string | string[];
  itemId: string;
  service: string;
  response: {
    id: number;
    number: string;
    result: {
      dob: string;
      name: string;
      number: string;
      fatherName: string;
    };
    instance: {
      id: string;
      callbackUrl: string;
    };
  };
}

export interface SignzySuccessResponse {
  essentials: {
    number: string;
  };
  id: string;
  patronId: string;
  task: string | string[];
  result: {
    name: string;
    number: string;
    typeOfHolder: string;
    isIndividual: boolean;
    isValid: boolean;
    firstName: string;
    middleName: string;
    lastName: string;
    title: string;
    panStatus: string;
    panStatusCode: string;
    aadhaarSeedingStatus: string;
    aadhaarSeedingStatusCode: string;
    lastUpdatedOn: string;
  };
}

export interface SignzyErrorResponse {
  error: {
    statusCode: number;
    name: string;
    message: string;
    status: number;
  };
}

export interface SignzyResponse extends SignzySuccessResponse, SignzySuccessResponseVersion1, SignzyErrorResponse {}

export type SignzyAuth = {
  id: string;
  ttl: number;
  created: string;
  userId: string;
};

export enum SignzyServiceRequestServiceKeyEnum {
  'IDENTITY' = 'Identity',
}

export enum SignzyServiceRequestTaskKeyEnum {
  FETCH = 'fetch',
  MASK_AADHAAR = 'aadhaarMasker',
  PAN_AADHAAR_LINK_STATUS = 'panAadhaarLinkStatus',
  BANK_TRANSFER = 'bankTransfer',
  NAME_MATCH = 'nameMatchV2',
}

export enum SignzyIdentityRequestTypeEnum {
  AADHAAR = 'aadhaar',
  INDIVIDUAL_PAN = 'individualPan',
}

export type SignzyIdentityRequestType = {
  type: 'aadhaar' | 'individualPan';
  email: string;
  callbackUrl: string;
  images: string[];
};

export type SignzyIdentityResponseType = {
  type: string;
  email: string;
  callbackUrl: string;
  images: string[];
  accessToken: string;
  autoRecognition: string[];
  verification: string[];
  forgeryCheck: string[];
  id: string;
  patronId: string;
};

export interface SignzyServiceErrorResponse {
  error: {
    statusCode: number;
    name: string;
    message: string;
    status: number;
  };
}

export class Signzy {
  protected get username(): string {
    return Env.get('SIGNZY_USERNAME');
  }

  protected get password(): string {
    return Env.get('SIGNZY_PASSWORD');
  }

  protected get signzyPrefix(): string {
    return Utils.isProduction() ? '' : 'preproduction.';
  }

  public async getPanDetail(pan: string): Promise<SignzyResponse> {
    const auth = await this.getAuth();

    const url = `https://${this.signzyPrefix}signzy.tech/api/v2/patrons/${auth.userId}/panv2`;

    const postData = {
      task: 'fetch',
      essentials: {
        number: pan,
      },
    };

    try {
      const { data } = await axios.post<SignzyResponse>(url, postData, {
        headers: { authorization: auth.id, 'Content-Type': 'application/json' },
      });
      return data;
    } catch (error) {
      return error.response.data;
    }
  }

  protected async getAuth(): Promise<SignzyAuth> {
    let auth = await Cache.get(CacheKeyEnum.SIGNZY_AUTH);
    if (!auth) {
      auth = await this.login();
      await Cache.tags(CacheKeyEnum.SIGNZY_AUTH).put(CacheKeyEnum.SIGNZY_AUTH, auth, CacheDurationEnum.THIRTY_DAYS);
    }
    return auth;
  }

  private async login(): Promise<SignzyAuth> {
    try {
      const url = `https://${this.signzyPrefix}signzy.tech/api/v2/patrons/login`;
      const auth = await axios.post<SignzyAuth>(url, {
        username: this.username,
        password: this.password,
      });
      return auth.data;
    } catch (e) {
      throw new InternalException('Unable to fetch PAN Details, we suggest you try after sometime.');
    }
  }
}
