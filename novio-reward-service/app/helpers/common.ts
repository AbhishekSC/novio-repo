import net from 'node:net';
import env from '#start/env';
import { customAlphabet } from 'nanoid';
import crypto from 'node:crypto';
import _ from 'lodash';
import { DateTime } from 'luxon';

export default class CommonHelper {
  private static privateSubnetList = new net.BlockList();

  public static PINCODE = /^\d{6}$/;

  static {
    this.privateSubnetList.addSubnet('127.0.0.0', 8);
    this.privateSubnetList.addSubnet('10.0.0.0', 8);
    this.privateSubnetList.addSubnet('172.16.0.0', 12);
    this.privateSubnetList.addSubnet('192.168.0.0', 16);
  }

  public static stringNanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 16);

  public static numberNanoid = customAlphabet('123456789', 15);

  public static random(min: number, max: number): number {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  public static uniqueString(length = 16): string {
    return CommonHelper.stringNanoid(length);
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
      result[_.camelCase(key)] = Array.isArray(value)
        ? value.map((item) =>
            _.isObject(item) ? this.toCamelCase(item as Record<string, unknown>, keepSnakeCase) : item,
          )
        : _.isObject(value)
          ? this.toCamelCase(value as Record<string, unknown>, keepSnakeCase)
          : value;
    });
    return keepSnakeCase ? _.assign(object, transformed) : transformed;
  }

  public static toSnakeCase(object: Record<string, unknown>, keepCamelCase = true): Record<string, unknown> {
    const transformed = _.transform(object, (result: Record<string, unknown>, value, key: string) => {
      result[_.snakeCase(key)] = Array.isArray(value)
        ? value.map((item) =>
            _.isObject(item) ? this.toSnakeCase(item as Record<string, unknown>, keepCamelCase) : item,
          )
        : _.isObject(value)
          ? this.toSnakeCase(value as Record<string, unknown>, keepCamelCase)
          : value;
    });
    return keepCamelCase ? _.assign(object, transformed) : transformed;
  }

  public static getAge(birthDate: DateTime | string): number {
    const dob = typeof birthDate === 'string' ? DateTime.fromISO(birthDate as string) : birthDate;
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

  public static getRandomNumber(length = 8): number {
    const base = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - base;
    return Math.floor(Math.random() * max) + base;
  }

  public static parseDate(dateString: string | null | undefined, format: string): string | null;
  public static parseDate<T extends string>(dateString: string | null | undefined, format: string, defaultValue: T): T;
  public static parseDate(
    dateString: string | null | undefined,
    format: string,
    defaultValue: string | null = null,
  ): string | null {
    if (!dateString) {
      return defaultValue;
    }

    const parsedDate = DateTime.fromFormat(dateString, format);
    if (!parsedDate.isValid) {
      return defaultValue;
    }

    return parsedDate.toISODate() ?? defaultValue;
  }
}
