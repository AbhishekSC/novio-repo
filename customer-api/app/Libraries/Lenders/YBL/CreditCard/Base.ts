import { validator } from '@ioc:Adonis/Core/Validator';
import axios, { AxiosResponse } from 'axios';
import _ from 'lodash';
import crypto from 'crypto';
import { join } from 'path';
import Env from '@ioc:Adonis/Core/Env';
import Application from '@ioc:Adonis/Core/Application';
import Utils from 'App/Utils/Utils';
import FileCache from 'App/Utils/FileCache';
import forge from 'node-forge';

interface RequestDataInterface {
  [key: string]: unknown;
}

interface ResponseDataInterface {
  [key: string]: unknown;
}

export type ApiResponseData<RDO extends ResponseDataInterface> = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requestRaw: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  responseRaw: any;
  response?: Partial<RDO>;
  responseTime: number;
  meta: Record<string, unknown>;
  encrypted_response: string;
};

export type ApiRequestDataDefault<ARDI extends RequestDataInterface> = Partial<ARDI>;

export default abstract class Base<
  RDI extends RequestDataInterface,
  ARDI extends RequestDataInterface,
  ARDO extends ResponseDataInterface,
  RDO extends ResponseDataInterface,
> {
  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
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

  public get productCode(): string {
    return Env.get('YES_BANK_PRODUCT_CODE');
  }

  public get partnerReferenceNumber(): string {
    return `crdl${Utils.uniqueId()}`;
  }

  public get userVerificationMode(): string {
    return `DEVICE_TOKEN`;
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
    return Utils.isProduction()
      ? 'https://api.yphub.yes.bank.in/services/card-management/v2/card'
      : 'https://yes-proxy.credilio.in/services/card-management/v2/card';
    // return Utils.isProduction() ? '' : 'https://api.uatyespayhub.in/services/card-management/v2/card';
  }

  public get certificatePath(): string {
    return join(Application.appRoot, 'certificates');
  }

  protected getRandomBytes(length: number): string {
    return crypto.createHash('sha512').update('fd85b494-aaaa').digest('base64').substring(0, length);
  }

  public get partnerKey(): string {
    return Env.get('YES_BANK_PARTNER_KEY');
  }

  public async postQuery(data: Partial<ARDI>): Promise<{
    response: AxiosResponse<ApiResponseData<RDO>>;
    symmetricKey: string;
    iv: string;
    encryptedData: string;
  }> {
    const symmetricKey = this.getRandomBytes(32);
    const iv = this.getRandomBytes(16);

    const encryptedData = this.encryptRequestBody(JSON.stringify(data), symmetricKey, iv);

    const requestBody = {
      body: encryptedData,
    };

    const headers = {
      'Content-Type': 'application/json',
      token: await this.signData(JSON.stringify(data)),
      key: await this.encryptKey(symmetricKey),
      partner: await this.encryptKey(this.partnerKey),
      iv,
    };

    try {
      const response = await axios.post<ApiResponseData<RDO>>(this.apiBaseUrl, requestBody, { headers });
      return { response, symmetricKey, iv, encryptedData };
    } catch (error) {
      return { response: error.response, symmetricKey, iv, encryptedData };
    }
  }

  public async signData(data: string): Promise<string> {
    const sign = crypto.createSign('RSA-SHA1');
    sign.update(data);
    sign.end();
    const privateKey = await FileCache.read(join(this.certificatePath, 'credilio-ybl-private.pem'), 'utf-8');
    return sign.sign(privateKey, 'base64');
  }

  public async verifyData(data: string, hash: string): Promise<boolean> {
    const verify = crypto.createVerify('RSA-SHA1');
    verify.update(data);
    verify.end();
    const publicKey = await FileCache.read(join(this.certificatePath, 'ybl-credilio-public.cer'), 'utf-8');
    return verify.verify(publicKey, hash, 'base64');
  }

  // AES/GCM/NoPadding
  public encryptRequestBody(plainText: string, secretKey: string, iv: string): string {
    const cipher = forge.cipher.createCipher('AES-GCM', secretKey);
    cipher.start({
      iv,
      tagLength: 128,
    });
    cipher.update(forge.util.createBuffer(plainText, 'utf8'));
    const result = cipher.finish();
    if (!result) {
      throw new Error(`Couldn't encrypt body: ${plainText}`);
    }
    const data = cipher.output.data;
    const tag = cipher.mode.tag.data;
    return forge.util.encode64(data + tag);
  }

  public decryptResponseData(encryptedData: string, secretKey: string, iv: string): string {
    const data = forge.util.decode64(encryptedData);
    const encryptData = data.slice(0, data.length - 16);
    const tag = data.slice(data.length - 16, data.length);
    const decipher = forge.cipher.createDecipher('AES-GCM', secretKey);
    decipher.start({
      iv,
      tag: forge.util.createBuffer(tag),
    });
    decipher.update(forge.util.createBuffer(encryptData));
    const result = decipher.finish();
    if (!result) {
      throw new Error(`Couldn't decrypt body: ${encryptedData}`);
    }
    const bytes = decipher.output.getBytes();
    return forge.util.decodeUtf8(bytes);
  }

  public async encryptKey(data: string): Promise<string> {
    const publicObj = forge.pki.publicKeyFromPem(
      await FileCache.read(join(this.certificatePath, 'ybl-credilio-public.cer'), 'utf-8'),
    );
    const bytes = publicObj.encrypt(data);
    return forge.util.encode64(bytes);
  }

  public async decryptKey(data: string): Promise<string> {
    const privateObj = forge.pki.privateKeyFromPem(
      await FileCache.read(join(this.certificatePath, 'credilio-ybl-private.pem'), 'utf-8'),
    );
    const bytes = forge.util.decode64(data);
    return privateObj.decrypt(bytes);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async decryptResponse(response: any): Promise<string> {
    const { data, headers } = response;
    const symmetricKey = await this.decryptKey(headers.key);
    const iv = headers.iv;
    const decryptedData = this.decryptResponseData(data.body, symmetricKey, iv);
    return JSON.parse(decryptedData);
  }

  public async call(data: Partial<RDI>): Promise<ApiResponseData<RDO>> {
    data = this.updateDefaultData(data);
    data = await this.validate(data);
    const requestData = this.transposeRequest(data);
    const hrStart = process.hrtime.bigint();
    const { response, symmetricKey, iv, encryptedData } = await this.postQuery(requestData);
    const hrEnd = process.hrtime.bigint();
    const responseTime = Math.round(Number(hrEnd - hrStart) / 1000000);

    let responseRaw = '';
    let decryptedResponse = {};
    let encResponse = {};
    if (response?.data) {
      encResponse = response.data;
      responseRaw = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      if (encResponse && response.headers?.key) {
        decryptedResponse = await this.decryptResponse(response);
      } else if (encResponse) {
        decryptedResponse = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
      }
    }

    return {
      requestRaw: requestData,
      responseRaw,
      response: decryptedResponse,
      responseTime,
      meta: { symmetricKey, iv },
      encrypted_response: encryptedData,
    };
  }
}
