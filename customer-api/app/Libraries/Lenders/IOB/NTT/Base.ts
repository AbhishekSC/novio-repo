import { validator } from '@ioc:Adonis/Core/Validator';
import Env from '@ioc:Adonis/Core/Env';
import Utils from 'App/Utils/Utils';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import EncryptionService from './Encryption';

export type DeepPartial<T> = T extends Array<infer U>
  ? Array<DeepPartial<U>>
  : T extends object
  ? { [K in keyof T]?: DeepPartial<T[K]> }
  : T;

export type ApiRequestDataDefault<ARDI extends Record<string, unknown>> = DeepPartial<ARDI>;

export type ApiResponseData<RDO extends Record<string, unknown>> = {
  requestRaw?: string;
  requestEncrypted?: string;
  responseRaw?: string;
  responseEncrypted?: string;
  response?: Partial<RDO>;
  responseTime?: number;
};

export default abstract class Base<
  RDI extends Record<string, unknown>,
  ARDI extends Record<string, unknown>,
  ARDO extends Record<string, unknown>,
  RDO extends Record<string, unknown>,
> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private validatorClass?: any) {
    this.validatorClass = validatorClass;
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

  public abstract requestKeyMap(): Record<string, string>;

  public abstract responseKeyMap(): Record<string, string>;

  private transpose(data: Record<string, unknown>, keyMap: Record<string, unknown>): Record<string, unknown> {
    return _.mapKeys(data, (_value, key) => _.get(keyMap, key, key));
  }

  public transposeRequest(data: Partial<RDI>): Partial<ARDI> {
    return this.transpose(data, this.requestKeyMap()) as Partial<ARDI>;
  }

  public transposeResponse(data: Partial<ARDO>): Partial<RDO> {
    return this.transpose(data, this.responseKeyMap()) as Partial<RDO>;
  }

  public get defaultRequestData(): ApiRequestDataDefault<RDI> {
    return {} as DeepPartial<RDI>;
  }

  public updateDefaultData(data: Partial<RDI>): Partial<RDI> {
    return _.merge({}, this.defaultRequestData, data);
  }

  public get apiBaseUrl(): string {
    return 'https://payment1.atomtech.in/ots';
  }

  public abstract get serviceEndpoint(): string;

  public get apiEndpointUrl(): string {
    return `${this.apiBaseUrl}/${this.serviceEndpoint}`;
  }

  public get timeout(): number {
    return 60 * 1000;
  }

  protected get merchId(): number {
    return Env.get('IOB_NTT_MERCH_ID');
  }

  public processRequestBeforeQuery(data: Partial<ARDI>): Record<string, unknown> {
    return data;
  }

  public processResponseBeforeTranspose(data: Record<string, unknown>): Record<string, unknown> {
    return data;
  }

  /**
   * Custom JSON stringify that formats amount fields with 2 decimal places
   * Outputs: "amount": 1.00 (number with decimals, not string)
   */
  private formatAmountJson(obj: Record<string, unknown>): string {
    const amountFields = ['amount', 'totalAmount', 'prodAmount', 'surchargeAmount'];

    const jsonString = JSON.stringify(obj, (key, value) => {
      if (amountFields.includes(key) && typeof value === 'number') {
        return `__AMOUNT_PLACEHOLDER__${value.toFixed(2)}__AMOUNT_PLACEHOLDER__`;
      }
      return value;
    });

    // Replace "__AMOUNT_PLACEHOLDER__1.00__AMOUNT_PLACEHOLDER__" with 1.00 (unquoted number)
    return jsonString.replace(/"__AMOUNT_PLACEHOLDER__(\d+\.\d{2})__AMOUNT_PLACEHOLDER__"/g, '$1');
  }

  public async postQuery(data: string): Promise<AxiosResponse> {
    try {
      return await axios.post(`${this.apiEndpointUrl}?encData=${data}&merchId=${this.merchId}`);
    } catch (error) {
      return error.response;
    }
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);

    const request = this.transposeRequest(data);
    const processedRequest = this.processRequestBeforeQuery(request);
    const jsonPayload = this.formatAmountJson(processedRequest as Record<string, unknown>);
    const encryptedRequest = EncryptionService.encrypt(jsonPayload);

    const startTime = process.hrtime.bigint();
    const response = await this.postQuery(encryptedRequest);
    const endTime = process.hrtime.bigint();

    let decryptedResponse: Record<string, unknown> = {};

    if (response?.data) {
      try {
        // Response format: encData=...&merchId=8952
        const responseData = typeof response.data === 'string' ? response.data : '';
        const urlParams = new URLSearchParams(responseData);
        const encData = urlParams.get('encData');

        if (encData) {
          const decrypted = EncryptionService.decrypt(encData);
          decryptedResponse = JSON.parse(decrypted);
        }
      } catch (error) {
        throw new Error(`Error decrypting response: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    const processedResponse = this.processResponseBeforeTranspose(decryptedResponse);
    const finalResponse = this.transposeResponse(processedResponse as Partial<ARDO>);

    return {
      requestRaw: jsonPayload,
      requestEncrypted: encryptedRequest,
      responseRaw: JSON.stringify(decryptedResponse),
      responseEncrypted: response?.data ?? '',
      response: finalResponse as Partial<RDO>,
      responseTime: Utils.ms(startTime, endTime),
    };
  }
}
