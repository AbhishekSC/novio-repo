import Config from '@ioc:Adonis/Core/Config';
import { validator } from '@ioc:Adonis/Core/Validator';

import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import Event from '@ioc:Adonis/Core/Event';
import Utils from 'App/Utils/Utils';
import { SpenseConfig } from '../Spense/contract/types';
import { SpenseErrorCodeEnum } from 'Contracts/enums/ErrorCode';
import { DateTime } from 'luxon';
import jwt from 'jsonwebtoken';

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw: string;
  responseRaw: string;
  response?: Partial<RDO>;
  responseTime: number;
};

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = Partial<ARDI>;

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  constructor(private validatorClass?: any) {
    this.validatorClass = validatorClass;
  }

  public get apiKey(): SpenseConfig {
    return Config.get('spense');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public get validator(): any {
    return this.validatorClass;
  }

  public get hasValidator(): boolean {
    return !!this.validatorClass;
  }

  public async validate(data: Partial<RDI>): Promise<Partial<RDI>> {
    if (this.hasValidator) {
      return validator.validate(new this.validator(data)) as Promise<Partial<RDI>>;
    }
    return data;
  }

  public abstract requestKeyMap(): Record<keyof RDI, keyof ARDI>;

  public abstract responseKeyMap(): Record<keyof ARDO, keyof RDO>;

  public get defaultRequestData(): ApiRequestDataDefault<RDI> {
    return {};
  }

  public get timeout(): number {
    return 5000;
  }

  public updateDefaultData(data: Partial<RDI>): Partial<RDI> {
    for (const [key, value] of Object.entries(this.defaultRequestData)) {
      data[key as keyof RDI] = data[key] ? data[key] : value;
    }
    return data;
  }

  public transposeRequest(data: Partial<RDI>): Partial<ARDI> {
    return this.transpose(data, this.requestKeyMap()) as Partial<ARDI>;
  }

  public transposeResponse(data: Partial<ARDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  private transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
  }

  public get apiBaseUrl(): string {
    return Utils.isProduction() ? 'https://sbm-accops.credilio.in' : 'https://sbm-accops-uat.credilio.in';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return [this.apiBaseUrl, this.serviceEndpoint].join('');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async postQuery(data: Record<string, any>): Promise<AxiosResponse> {
    try {
      const options = {
        timeout: this.timeout,
        headers: {
          kid: this.apiKey.spenseKeyId,
          Authorization: `Bearer ${this.jwtToken}`,
        },
      };
      return await axios.post(this.apiEndpointUrl, data, options);
    } catch (error) {
      Event.emit('log-object', {
        error: { code: SpenseErrorCodeEnum.SPENSE_STREAM_TIMEOUT_ERROR },
        context: 'spense',
        message: 'spense-error',
      });
      return error.response;
    }
  }

  public get jwtToken(): string {
    const payload = {
      iat: Math.floor(DateTime.now().toSeconds()),
    };
    const secretKey = this.apiKey.spenseJwtSecretKey;
    const signOptions: jwt.SignOptions = { algorithm: 'HS256', header: { kid: this.apiKey.spenseKeyId, alg: 'HS256' } };

    return jwt.sign(payload, secretKey, signOptions);
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  public processResponseAfterTranspose(data: Partial<RDO>): Partial<RDO> {
    return data;
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestTransposed = this.transposeRequest(data);
    const requestData = this.processRequestBeforeQuery(requestTransposed);
    const startTime = process.hrtime.bigint();
    const response = await this.postQuery(requestData);
    const endTime = process.hrtime.bigint();
    let responseRaw = '';
    let responseTransposed = {};
    if (response?.data) {
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (typeof response.data === 'string') {
        responseTransposed = {};
      } else {
        responseTransposed = this.processResponseBeforeTranspose(response.data);
        responseTransposed = this.transposeResponse(responseTransposed);
        responseTransposed = this.processResponseAfterTranspose(responseTransposed);
      }
    }

    return {
      requestRaw: JSON.stringify(requestData),
      responseRaw,
      response: responseTransposed,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
