import net from 'node:net';
import env from '#start/env';
import { customAlphabet } from 'nanoid';
import crypto from 'node:crypto';
import _ from 'lodash';
import { DateTime } from 'luxon';

export default class CommonHelper {
  private static readonly privateSubnetList = new net.BlockList();

  private static readonly RFC1918_SUBNET_10 = [10, 0, 0, 0].join('.');

  private static readonly RFC1918_SUBNET_172 = [172, 16, 0, 0].join('.');

  private static readonly RFC1918_SUBNET_192 = [192, 168, 0, 0].join('.');

  public static readonly PINCODE = /^\d{6}$/;

  static {
    this.privateSubnetList.addSubnet('127.0.0.0', 8);
    this.privateSubnetList.addSubnet(this.RFC1918_SUBNET_10, 8);
    this.privateSubnetList.addSubnet(this.RFC1918_SUBNET_172, 12);
    this.privateSubnetList.addSubnet(this.RFC1918_SUBNET_192, 16);
  }

  public static readonly stringNanoid = customAlphabet(
    '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    16,
  );

  public static readonly numberNanoid = customAlphabet('123456789', 15);

  public static random(min: number, max: number): number {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(crypto.randomInt(0, max - min + 1)) + min;
  }

  public static uniqueString(length = 16): string {
    return CommonHelper.stringNanoid(length);
  }

  public static numberNanoId(size = 15): string {
    const nanoId = customAlphabet('123456789', size);
    return nanoId();
  }

  public static uniqueOliveUpiTransactionId(): string {
    return CommonHelper.numberNanoId(35);
  }

  public static hash(text: string, algorithm = 'sha256'): string {
    return crypto.createHash(algorithm).update(text).digest('hex');
  }

  public static async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  public static isProduction(): boolean {
    return env.get('NODE_ENV') === 'production';
  }

  public static isIpV4PrivateAddress(ipAddress: string): boolean {
    return net.isIPv4(ipAddress) && this.privateSubnetList.check(ipAddress);
  }

  public static ms(startTime: bigint, endTime: bigint): number {
    return Math.round(Number(endTime - startTime) / 1000000);
  }

  public static toCamelCase(object: Record<string, unknown>, keepSnakeCase = true): Record<string, unknown> {
    const transformed = _.transform(object, (result: Record<string, unknown>, value, key: string) => {
      result[_.camelCase(key)] = _.isObject(value)
        ? this.toCamelCase(value as Record<string, unknown>, keepSnakeCase)
        : value;
    });
    return keepSnakeCase ? Object.assign(object, transformed) : transformed;
  }

  public static toSnakeCase<T>(obj: T): T {
    if (Array.isArray(obj)) {
      return obj.map((item) => CommonHelper.toSnakeCase(item)) as T;
    }
    if (obj !== null && typeof obj === 'object') {
      return Object.keys(obj as object).reduce((acc, key) => {
        const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        // Only set the snake_case key — don't keep the original camelCase key
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (acc as any)[snakeKey] = CommonHelper.toSnakeCase((obj as any)[key]);
        return acc;
      }, {} as T);
    }

    return obj;
  }

  public static getAge(birthDate: DateTime | string): number {
    const dob = typeof birthDate === 'string' ? DateTime.fromISO(birthDate) : birthDate;
    const difference = DateTime.local().diff(dob, 'years');
    return Math.floor(difference.years);
  }

  public static maskPan(value?: string): string {
    return `XXXXXX${value?.substring(6, 10)}`;
  }

  public static removeSpecialCharacters(value: string, replaceWith = ' '): string {
    return value
      .replace(/[^a-zA-Z0-9 ]/g, replaceWith)
      .replace(/\s+/g, replaceWith)
      .trim();
  }

  public static toBoolean(value: string | number | boolean): boolean {
    return ['1', 1, 'true', true].includes(value);
  }

  public static getPercentage(value: number, total: number): number {
    return Math.floor((value / total) * 100);
  }

  public static getProgressBar(current: number, total: number): string {
    const percent = this.getPercentage(current, total);
    const completed = Math.ceil(percent / 3);
    const incomplete = Math.ceil((100 - percent) / 3);
    return `[${new Array(completed).join('=')}${new Array(incomplete).join(' ')}] ${percent}% :: ${current}/${total}`;
  }

  public static parseDate(dateString: unknown, format: string): string | null;

  public static parseDate<T extends string>(dateString: unknown, format: string, defaultValue: T): T;

  public static parseDate(dateString: unknown, format: string, defaultValue: string | null = null): string | null {
    if (!dateString) {
      return defaultValue;
    }

    const parsedDate = DateTime.fromFormat(dateString as string, format);
    if (!parsedDate.isValid) {
      return defaultValue;
    }

    return parsedDate.toISODate() ?? defaultValue;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static isEmptyObject(object: Record<string, any>): boolean {
    return !Object.values(object).some((value) => {
      if (Array.isArray(value)) {
        return value.length > 0;
      }
      if (value?.constructor === Object) {
        return Object.keys(value).length > 0;
      }
      return value !== undefined && value !== null && value !== '';
    });
  }

  public static collectionToString(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    value: any,
  ): string {
    let str = '';
    if (_.isString(value)) {
      return value;
    } else if (value && Array.isArray(value)) {
      value.forEach((v) => {
        str += this.collectionToString(v);
      });
    } else if (_.isObject(value)) {
      _.forEach(value as unknown as Array<Record<string, unknown>>, (val, key) => {
        str += `${key}:${this.collectionToString(val)}, `;
      });
    }
    return str;
  }

  public static isValidJSONString(value: string): boolean {
    if (typeof value !== 'string') {
      return false;
    }
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object';
    } catch {
      return false;
    }
  }
}
