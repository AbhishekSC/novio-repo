import crypto from 'crypto';
import Env from '@ioc:Adonis/Core/Env';
import { DateTime } from 'luxon';
import _ from 'lodash';
import { customAlphabet } from 'nanoid';
import net from 'net';
import { Parser } from 'json2csv';
import fs from 'fs';
import csvParser from 'csv-parser';
import { EXTERNAL_API_ROUTES } from 'Contracts/constants/ExternalApis';

export default class Utils {
  private static privateSubnetList = new net.BlockList();

  static {
    this.privateSubnetList.addSubnet('127.0.0.0', 8);
    this.privateSubnetList.addSubnet('10.0.0.0', 8);
    this.privateSubnetList.addSubnet('172.16.0.0', 12);
    this.privateSubnetList.addSubnet('192.168.0.0', 16);
  }

  public static readonly ON_ARRIVAL_FLIGHT_BOOKING_MIN_APP_VERSION = '1.9.1';

  public static getOnArrivalApiEndpointUrl(): string {
    return Utils.isProduction() ? 'https://credilio.onarrival.travel/' : 'https://uat-credilio.onarrival.travel/';
  }

  public static readonly PERSONAL_INFO_CAPTURE_ROLLOUT_APP_VERSION = '1.7.0';

  public static readonly COMPONENT_MODE_TRANSFORMATION_APP_VERSION = '1.8.0';

  public static readonly DISCOVERY_JOURNEY_ROLLOUT_APP_VERSION = '1.9.0';

  public static readonly REFER_AND_EARN_ROLLOUT_APP_VERSION = '1.9.2';

  public static readonly REWARDS_LISTING_BANNER_ROLLOUT_APP_VERSION = '1.9.3';

  public static readonly VOUCHER_MASTER_V2_APP_VERSION = '1.9.6';

  public static readonly NOVIO_COSTING_ROLLOUT_APP_VERSION = '1.9.6';

  public static readonly PAYU_ROLLOUT_APP_VERSION = '1.9.12';

  public static readonly NOVIO_CLOSED_STATUS_ROLLOUT_APP_VERSION = '1.9.16';

  public static readonly NOVIO_CARDS_TAB_ROLLOUT_APP_VERSION = '1.9.20';

  public static readonly IOB_ENHANCEMENT_ROLLOUT_APP_VERSION = '1.9.21';

  public static readonly IOB_ENHANCEMENT_ROLLOUT_APP_VERSION_PHASE_2 = '1.9.23';

  public static readonly SBM_HEADLESS_ROLLOUT_APP_VERSION = '1.9.28';

  public static readonly ENABLE_UPI_SHORTCUT_ROLLOUT_APP_VERSION = '1.9.28';

  public static readonly SPEND_VOUCHER_ROLLOUT_APP_VERSION = '1.9.21';

  public static UPI_REGISTRATION_POPUP_ROLLOUT_APP_VERSION = '1.9.30';

  public static readonly YES_CO_BRAND_CARD_ROLLOUT_APP_VERSION = '1.10.0';

  public static readonly NOVIO_UPI_ROLLOUT_APP_VERSION = '1.9.30';

  public static readonly DISCOVERY_USER_STATIC_PROMO_COINS = 1000;

  public static readonly DISCOVERY_SESSION_EXPIRY_HOURS = 24;

  public static readonly MAX_NOVIO_SCORE_HISTORY_MONTH = 6;

  public static readonly MAX_MOBILE_PAN_MAPPING_COUNT = 3;

  public static readonly bureauReportWaitingPeriodInSeconds = 5;

  public static readonly ROUTE_ID_REGEX = /^[0-9]{14,18}$/;

  public static readonly DATE_YYYY_MM_DD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|1[0-9]|2[0-9]|3[0-1])$/;

  public static readonly DATE_DD_MM_YYYY = /^(0[1-9]|1[0-9]|2[0-9]|3[0-1])-(0[1-9]|1[0-2])-\d{4}$/;

  public static readonly DATE_MM_DD_YYYY_SLASH = /^(0[1-9]|1[0-2])\/(0[1-9]|1[0-9]|2[0-9]|3[0-1])\/\d{4}$/;

  public static readonly TIME_HH_MM_SS_COLON = /^([0-1][0-9]|2[0-3]):([0-5][0-9]):([0-5][0-9])$/;

  public static readonly NUMERIC = /^[0-9]+$/;

  public static readonly ALPHANUMERIC = /^[A-Za-z0-9]+$/;

  public static readonly ALPHANUMERIC_WITH_SPACE = /^[A-Za-z0-9 ]+$/;

  public static readonly REFER_AND_EARN_ORGANIZATION_CODE = 'ORG04062';

  public static readonly ALPHABETS_WITH_OPTIONAL_SPACE_IN_BETWEEN = /^[a-zA-Z]+ ?[a-zA-Z]*$/;

  public static readonly STD_CODE = /^0?[1-9]\d{1,4}$/;

  public static readonly ALPHANUMERIC_WITH_NO_MORE_THAN_TWO_REPETITIVE_CHARACTERS = /^(?!.*([a-zA-Z])\1{2})[^]+$/i;

  public static readonly stringNanoid = customAlphabet(
    '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    16,
  );

  public static readonly SPECIAL_CHARACTERS = /[`!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~\s]/;

  public static readonly numberNanoid = customAlphabet('123456789', 15);

  public static readonly PINCODE = /^\d{6}$/;

  public static readonly IFSC_CODE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

  // Controls the visibility of the IOB payment option.
  // At least one of IOB_SHOW_TPV_PAYMENT or IOB_SHOW_UPI_PAYMENT must be true.
  public static readonly IOB_SHOW_TPV_PAYMENT = true;

  public static readonly IOB_SHOW_UPI_PAYMENT = true;

  // When true, launches the UPI app in-app; when false, redirects to Razorpay's hosted flow.
  public static readonly IOB_LOAD_UPI_IN_APP = true;

  // IST (Indian Standard Time) timezone offset: UTC+5:30
  public static readonly IST_OFFSET = { hours: 5, minutes: 30 };

  public static get getAppBaseUrl(): string {
    return Env.get('APP_BASE_URL');
  }

  public static numberNanoId(size = 15): string {
    const nanoId = customAlphabet('123456789', size);
    return nanoId();
  }

  public static randomUuid(): string {
    return crypto.randomUUID();
  }

  public static random(min: number, max: number): number {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  public static uniqueString(length = 16): string {
    return Utils.stringNanoid(length);
  }

  public static uniqueOliveUpiTransactionId(): string {
    return Utils.numberNanoId(35);
  }

  public static uniqueId(): number {
    return Number.parseInt(`${Date.now()}${Utils.random(111, 999)}`);
  }

  public static uniqueNanoId(): number {
    return Number.parseInt(Utils.numberNanoId());
  }

  public static hash(text: string, algorithm = 'sha256'): string {
    return crypto.createHash(algorithm).update(text).digest('hex');
  }

  public static async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  public static async addRandomDelay(min = 500, max = 2000): Promise<void> {
    const delayInMs = Math.floor(Math.random() * (max - min + 1) + min);
    await Utils.delay(delayInMs);
  }

  public static isProduction(): boolean {
    return Env.get('NODE_ENV') === 'production';
  }

  public static getCustomerLastName(lastName?: string | null, fullName?: string, sameAsFullName = false): string {
    if (sameAsFullName) {
      return (lastName ?? fullName) as string;
    }
    return lastName as string;
  }

  public static formatBirthDate(birthDate?: DateTime, format = 'yyyy-MM-dd'): DateTime | undefined {
    return birthDate
      ? (DateTime.fromISO(birthDate as unknown as string).toFormat(format) as unknown as DateTime)
      : undefined;
  }

  public static removeSpecialCharacters(value: string, replaceWith = ' '): string {
    return value
      .replace(/[^a-zA-Z0-9 ]/g, replaceWith)
      .replace(/\s+/g, replaceWith)
      .trim();
  }

  public static removeAnyHtmlTag(value: string): string {
    return value
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, 'and ')
      .replace('&nbsp;', '')
      .trim();
  }

  public static recursiveTruncate(object: Record<string, unknown>, length = 30): Record<string, unknown> {
    return _.transform(object, (result: Record<string, unknown>, value, key: string) => {
      result[key] = _.isObject(value)
        ? Utils.recursiveTruncate(value as Record<string, unknown>)
        : _.isString(value)
        ? value.trim().substring(0, length).trim()
        : value;
    });
  }

  public static isNumber(number: string): boolean {
    return !isNaN(Number(number)) && isFinite(Number(number));
  }

  public static splitAddressInThree(fullAddress: string): {
    addressLineOne: string;
    addressLineTwo: string;
    addressLineThree: string;
    landmark: string;
  } {
    const addressArray = fullAddress.split(' ');
    let addressLineOne = '';
    let addressLineTwo = '';
    let addressLineThree = '';
    let landmark = '';

    let isAddressLineOneCompleted = false;
    let isAddressLineTwoCompleted = false;
    let isAddressLineThreeCompleted = false;

    for (const wordFromAddress of addressArray) {
      if (!wordFromAddress) {
        continue;
      }

      const addressLineOneUpdatedLength = addressLineOne.length + wordFromAddress.length + 1;
      const addressLineTwoUpdatedLength = addressLineTwo.length + wordFromAddress.length + 1;
      const addressLineThreeUpdatedLength = addressLineThree.length + wordFromAddress.length + 1;

      if (!isAddressLineOneCompleted && addressLineOneUpdatedLength <= 30) {
        addressLineOne = [addressLineOne, wordFromAddress].join(' ').trim();
      } else if (!isAddressLineTwoCompleted && addressLineTwoUpdatedLength <= 30) {
        isAddressLineOneCompleted = true;
        addressLineTwo = [addressLineTwo, wordFromAddress].join(' ').trim();
      } else if (!isAddressLineThreeCompleted && addressLineThreeUpdatedLength <= 30) {
        isAddressLineTwoCompleted = true;
        addressLineThree = [addressLineThree, wordFromAddress].join(' ').trim();
      } else {
        isAddressLineThreeCompleted = true;
        landmark = [landmark, wordFromAddress].join(' ').trim();
      }
    }

    return { addressLineOne, addressLineTwo, addressLineThree, landmark: landmark.slice(0, 30) };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static isEmptyObject(object: Record<string, any>): boolean {
    return !Object.values(object).some((value) => {
      if (Array.isArray(value)) {
        return value.length > 0;
      }
      if (value && value.constructor === Object) {
        return Object.keys(value).length > 0;
      }
      return value !== undefined && value !== null && value !== '';
    });
  }

  public static collectionToString(
    value: Record<string, unknown> | string | Array<Record<string, unknown>> | undefined | null,
  ): string {
    let str = '';
    if (_.isString(value)) {
      return value;
    } else if (value && _.isArray(value)) {
      value.map((v) => {
        str += this.collectionToString(v);
      });
    } else if (_.isObject(value)) {
      _.forEach(value as unknown as Array<Record<string, unknown>>, (val, key) => {
        str += `${key}:${this.collectionToString(val)}, `;
      });
    }
    return str;
  }

  public static toCamelCase(object: Record<string, unknown>): Record<string, unknown> {
    const transformed = _.transform(object, (result: Record<string, unknown>, value, key: string) => {
      result[_.camelCase(key)] = _.isObject(value) ? Utils.toCamelCase(value as Record<string, unknown>) : value;
    });
    return transformed;
  }

  public static toSnakeCase(object: Record<string, unknown>): Record<string, unknown> {
    const transformed = _.transform(object, (result: Record<string, unknown>, value, key: string) => {
      result[_.snakeCase(key)] = _.isObject(value) ? Utils.toSnakeCase(value as Record<string, unknown>) : value;
    });
    return transformed;
  }

  public static removeNonAsciiCharacters(input: string): string {
    return input.replace(/[\u{0080}-\u{FFFF}]/gu, '').trim();
  }

  public static getAge(birthDate: DateTime | string): number {
    const dob = typeof birthDate === 'string' ? DateTime.fromISO(birthDate as string) : birthDate;
    const difference = DateTime.local().diff(dob, 'years');
    return Math.floor(difference.years);
  }

  public static toBoolean(value: string | number | boolean): boolean {
    return ['1', 1, 'true', true, 'TRUE'].includes(value);
  }

  public static isValidJSONString(value: string): boolean {
    if (typeof value !== 'string') {
      return false;
    }
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object';
    } catch (error) {
      return false;
    }
  }

  public static formatAmountAsCurrency(amount: number): string {
    return `₹${Intl.NumberFormat('en-IN').format(amount)}`;
  }

  public static getProgressBar(current: number, total: number): string {
    const percent = Math.floor((current / total) * 100);
    const completed = Math.ceil(percent / 3);
    const incomplete = Math.ceil((100 - percent) / 3);
    return `[${new Array(completed).join('=')}${new Array(incomplete).join(' ')}] ${percent}% :: ${current}/${total}`;
  }

  public static doesContainsSpecialCharsAndSpace(str: string): boolean {
    return this.SPECIAL_CHARACTERS.test(str);
  }

  public static canSendOtpInResponse(mobile: number): boolean {
    return !Utils.isProduction() || mobile === 9999999991;
  }

  public static otp(length = 4): number {
    const base = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - base;
    return Math.floor(Math.random() * max) + base;
  }

  public static maskMobile(value: number | string): string {
    value = value.toString();
    return value.substring(0, 2) + '******' + value.substring(8, 10);
  }

  public static maskMobileForSimBinding(value: number | string): string {
    value = value.toString();
    return '***** *' + value.substring(6);
  }

  public static truncate(value: string, length: number): string {
    return value && value.length > length ? value.substring(0, length) : value;
  }

  public static maskBureauMobile(value: number | string): string {
    value = value.toString();
    return value.substring(0, 2) + 'XXXXX' + value.substring(7, 10);
  }

  public static maskBirthDate(): string {
    return '**/**/****';
  }

  public static get skipBureau(): boolean {
    return this.toBoolean(Env.get('SKIP_BUREAU_FLOW'));
  }

  public static get defaultCardImage(): string {
    return 'https://cdn.credilio.in/static/credit-card/default.svg';
  }

  public static get credilioCallCentreNumber(): number {
    return Number(Env.get('CREDILIO_CALL_CENTER_NUMBER'));
  }

  public static maskData(key: string, value: string | number): string {
    let first = 0;
    let last = 0;
    const snakeCaseKey = _.snakeCase(key);
    value = (value as string).toString() as string;
    switch (snakeCaseKey) {
      case 'pan':
        first = 2;
        last = 3;
        break;
      case 'mobile':
        first = 2;
        last = 2;
        break;
      case 'email':
        first = 2;
        last = value.split('@')?.[1].length + 1;
        break;
      default:
        first = 2;
        break;
    }
    const asteriskLength = value.length - (first + last);
    const asteriskString = new Array(asteriskLength + 1).join('*');
    return value.substring(0, first) + asteriskString + value.substring(value.length - last);
  }

  public static toUTC(dateTime: DateTime): DateTime {
    return DateTime.fromISO(DateTime.fromISO(dateTime as unknown as string).toFormat('yyyy-LL-dd')).toUTC();
  }

  public static async getUserName(
    fullName: string,
  ): Promise<{ firstName: string; middleName: string; lastName: string }> {
    fullName = Utils.removeSpecialCharacters(fullName);
    const names = fullName.split(/\s+/);
    const firstName = names.shift() ?? '';
    const lastName = names.pop() ?? '';
    const middleName = names.length > 0 ? names.join(' ') : '';
    return { firstName, middleName, lastName };
  }

  public static isIpV4PrivateAddress(ipAddress: string): boolean {
    return net.isIPv4(ipAddress) && this.privateSubnetList.check(ipAddress);
  }

  public static ms(startTime: bigint, endTime: bigint): number {
    return Math.round(Number(endTime - startTime) / 1000000);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static keyExists(data: any, key: string): any | null {
    if (!data || (typeof data !== 'object' && !Array.isArray(data))) {
      return null;
    } else if (data.hasOwnProperty(key)) {
      return data[key];
    } else if (Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) {
        const result = this.keyExists(data[i], key);
        if (result) {
          return result;
        }
      }
    } else {
      for (const k in data) {
        const result = this.keyExists(data[k], key);
        if (result) {
          return result;
        }
      }
    }

    return null;
  }

  public static rate(amount: number): number {
    return Number((amount / 1.18).toFixed(2));
  }

  public static cgst(amount: number): number {
    return Number((amount * 0.09).toFixed(2));
  }

  public static sgst(amount: number): number {
    return Number((amount * 0.09).toFixed(2));
  }

  public static igst(): number {
    return 0;
  }

  public static getFinancialYear(date: string): string {
    const a = new Date(date);
    const year = a.getFullYear();
    const month = a.getMonth() + 1;
    let fiscalYearStart;
    let fiscalYearEnd;
    if (month >= 4) {
      fiscalYearStart = year;
      fiscalYearEnd = year + 1;
    } else {
      fiscalYearStart = year - 1;
      fiscalYearEnd = year;
    }

    // Extract last two digits of the years
    const fiscalYearStartShort = fiscalYearStart.toString().slice(-2);
    const fiscalYearEndShort = fiscalYearEnd.toString().slice(-2);

    return `${fiscalYearStartShort}-${fiscalYearEndShort}`;
  }

  public static InvoiceSacNumber = 999799;

  public static InvoiceFilename = 'novio_invoice.pdf';

  public static NovioScoreInvoiceS3Path = 'invoices/novio-score/';

  public static get logoImage(): string {
    return 'https://cdn.novio.in/static/images/novio.png';
  }

  public static getInvoiceSerialNumber({
    invoiceNumber,
    financialYear,
  }: {
    invoiceNumber: number;
    financialYear: string;
  }): string {
    return invoiceNumber < 10 ? `NOV/${financialYear}/0${invoiceNumber}` : `NOV/${financialYear}/${invoiceNumber}`;
  }

  public static getRewardInvoiceSerialNumber({
    invoiceNumber,
    rewardDate,
  }: {
    invoiceNumber: number;
    rewardDate: DateTime;
  }): string {
    const monthYear = `${rewardDate.month.toString().padStart(2, '0')}${rewardDate.year}`;
    const invoiceStr = invoiceNumber.toString().padStart(4, '0');

    return `#${monthYear}${invoiceStr}`;
  }

  public static convertArrayValuesToString(values: string[]): string {
    if (values.length === 0) {
      return '';
    }
    if (values.length === 1) {
      return values[0];
    }
    if (values.length === 2) {
      return values.join(' and ');
    }

    const allButLast = values.slice(0, -1).join(', ');
    const last = values[values.length - 1];
    return `${allButLast} and ${last}`;
  }

  public static formatDate(date: string): DateTime {
    return DateTime.fromMillis(Number(date)).isValid
      ? DateTime.fromMillis(Number(date))
      : DateTime.fromISO(date).isValid
      ? DateTime.fromISO(date)
      : DateTime.fromJSDate(new Date(date)).isValid
      ? DateTime.fromJSDate(new Date(date))
      : DateTime.local();
  }

  public static parseDateTime(value: DateTime | Date | string | null | undefined): DateTime | null {
    if (value === null || value === undefined) {
      return null;
    }

    if (DateTime.isDateTime(value)) {
      return value.isValid ? value : null;
    }

    if (value instanceof Date) {
      const dateTimeValue = DateTime.fromJSDate(value);
      return dateTimeValue.isValid ? dateTimeValue : null;
    }

    const dateString = value.trim();
    const parsedDate = [
      DateTime.fromISO(dateString, { setZone: true }),
      DateTime.fromSQL(dateString, { setZone: true }),
      DateTime.fromFormat(dateString, 'yyyy-MM-dd HH:mm:ss.SZZ', { setZone: true }),
      DateTime.fromFormat(dateString, 'yyyy-MM-dd HH:mm:ssZZ', { setZone: true }),
    ].find((candidate) => candidate.isValid);

    return parsedDate ?? null;
  }

  public static fromUtcToIst(value: DateTime | Date | string | null | undefined, format = 'dd/MM/yyyy'): string | null {
    if (value === null || value === undefined) {
      return null;
    }

    let dateTime: DateTime | null = null;

    if (DateTime.isDateTime(value)) {
      dateTime = value.isValid ? value : null;
    } else if (value instanceof Date) {
      dateTime = DateTime.fromJSDate(value, { zone: 'utc' });
    } else if (typeof value === 'string' && value.trim()) {
      const dateString = value.trim();
      dateTime = DateTime.fromISO(dateString, { zone: 'utc' });
      if (!dateTime?.isValid) {
        dateTime = DateTime.fromSQL(dateString, { zone: 'utc' });
      }
      if (!dateTime?.isValid) {
        dateTime = DateTime.fromFormat(dateString, 'yyyy-MM-dd HH:mm:ss.SSS', { zone: 'utc' });
      }
      if (!dateTime?.isValid) {
        dateTime = DateTime.fromFormat(dateString, 'yyyy-MM-dd HH:mm:ss', { zone: 'utc' });
      }
      if (!dateTime?.isValid) {
        dateTime = DateTime.fromJSDate(new Date(dateString));
      }
    }

    if (!dateTime?.isValid) {
      return String(value);
    }

    return dateTime.setZone('Asia/Kolkata').toFormat(format);
  }

  public static normalizeDateToISODate(date: string): string | undefined {
    const isoDate = DateTime.fromISO(date, { setZone: true });
    if (isoDate.isValid) {
      return isoDate.toISODate() ?? undefined;
    }

    const formattedDate = DateTime.fromFormat(date, 'yyyy-MM-dd');
    if (formattedDate.isValid) {
      return formattedDate.toISODate() ?? undefined;
    }

    return undefined;
  }

  public static capitalizeValuePackCategory = (category: string): string => {
    return _.map(category.split(' '), _.capitalize).join(' ');
  };

  public static jsonToCsv<T>(fields: string[], data: T[]): string {
    const json2csv = new Parser({ fields });
    return json2csv.parse(data);
  }

  public static async unlink(path: string): Promise<boolean> {
    try {
      await fs.promises.unlink(path);
      return true;
    } catch (e) {
      return false;
    }
  }

  public static cacheStorage(): string {
    const connections = ['redis'];
    return connections[Math.floor(Math.random() * connections.length)];
  }

  public static maskPan(value?: string): string {
    return `XXXXXX${value?.substring(6, 10)}`;
  }

  public static calculateCardCurrentSpend(utilization: number, threshold: number): number {
    return (utilization / 100) * threshold;
  }

  public static async csvToJson<T>(filePath: string): Promise<T[]> {
    const result: T[] = [];
    return new Promise((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(csvParser({ mapHeaders: ({ header }) => header.trim() }))
        .on('data', (data) => result.push(data))
        .on('end', () => {
          resolve(result);
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  public static extractOrganizationCode(data: string): string | undefined {
    return data?.toString()?.match(/ORG\d{5}/)?.[0];
  }

  public static canUpdateUtmFields({ utmSource, utmCampaign }: { utmSource: string; utmCampaign: string }): boolean {
    const isUntrackedSource = !utmSource || utmSource.toLowerCase() === 'organic';
    const isUntrackedCampaign =
      !utmCampaign || ['unattributed', 'organic', 'unknown'].includes(utmCampaign?.toLowerCase());
    return isUntrackedSource && isUntrackedCampaign;
  }

  // Flatten nested objects into parent_child key-value pairs
  public static mapKeyWithValue(
    source: Record<string, unknown>,
    target: Record<string, unknown> = {},
    parentKey?: string,
  ): Record<string, unknown> {
    if (!source) {
      return {};
    }

    const keysToIgnore = ['context', 'phone', 'email', 'address', 'gender', 'dob'];
    for (const [key, value] of Object.entries(source)) {
      if (keysToIgnore.includes(key)) {
        continue;
      }

      const composedKey = parentKey ? `${parentKey}_${key}` : `${key}`;
      if (!value) {
        target[composedKey] = '';
      } else if (typeof value !== 'object') {
        target[composedKey] = value;
      } else {
        this.mapKeyWithValue(value as Record<string, unknown>, target, composedKey);
      }
    }
    return target;
  }

  public static getSbmLeadResumeUrl(leadId: number): string {
    const baseUrl = Env.get('CREDILIO_CUSTOMER_BASE_URL');
    return `${baseUrl}/v2/credit-card/resume-journey/?lid=${leadId}`;
  }

  public static getDcbLeadResumeUrl(leadId: number): string {
    const baseUrl = Env.get('CREDILIO_CUSTOMER_BASE_URL');
    return `${baseUrl}/v2/dcb-credit-card/resume-journey/?lid=${leadId}`;
  }

  public static maskString(value: string, unmaskedCharsCount: number): string {
    const maskedSection = '****';
    const unmaskedSection = value.slice(-unmaskedCharsCount);
    return maskedSection + unmaskedSection;
  }

  public static formatDateWithOrdinal(date?: DateTime | null, monthFormat: 'LLL' | 'LLLL' = 'LLL'): string {
    if (!date?.isValid) {
      return '';
    }

    const day = date.day;
    const suffix = this.getOrdinalSuffix(day);
    const monthYear = date.toFormat(`${monthFormat} yyyy`);

    return `${day}${suffix} ${monthYear}`;
  }

  private static getOrdinalSuffix(day: number): string {
    if (day > 3 && day < 21) {
      return 'th';
    }
    switch (day % 10) {
      case 1:
        return 'st';
      case 2:
        return 'nd';
      case 3:
        return 'rd';
      default:
        return 'th';
    }
  }

  public static isAppVersionGreaterOrEqualToBaseVersion(appVersion: string | undefined, baseVersion: string): boolean {
    if (!appVersion) {
      return false;
    }
    const parseVersion = (v: string): number[] => v.split('.').map(Number);
    const [v1, v2, v3] = parseVersion(appVersion);
    const [b1, b2, b3] = parseVersion(baseVersion);

    if (v1 !== b1) {
      return v1 > b1;
    }
    if (v2 !== b2) {
      return v2 > b2;
    }
    return v3 >= b3;
  }

  public static TRANSACTION_LOGO_PROMOTIONAL_COINS = 'https://cdn.novio.in/static/icons/promo-icon.png';

  public static TRANSACTION_LOGO_FLIGHT_EARNED = 'https://cdn.novio.in/static/icons/flight-icon.png';

  public static TRANSACTION_LOGO_HOTEL_EARNED = '';

  public static TRANSACTION_LOGO_SBM_SPEND_REWARDS = 'https://cdn.novio.in/static/icons/sbm-rewards-icon.png';

  public static TRANSACTION_LOGO_DCB_SPEND_REWARDS = 'https://cdn.novio.in/static/icons/dcb-rewards-icon.png';

  public static TRANSACTION_LOGO_UPI = 'https://cdn.novio.in/static/icons/upi-icon.png';

  public static TRANSACTION_LOGO_FLIGHT_BOOKING = 'https://cdn.novio.in/static/icons/flight-icon.png';

  public static TRANSACTION_LOGO_HOTEL_BOOKING = '';

  public static TRANSACTION_LOGO_VOUCHER_PURCHASE = '';

  public static TRANSACTION_LOGO_PROMO_EXPIRED = 'https://cdn.novio.in/static/icons/promo-icon.png';

  public static getIpAddress(rawIp: string): string {
    const ipWithoutMapping = rawIp.includes('::ffff:') ? rawIp.split('::ffff:')[1] : rawIp;
    return ipWithoutMapping.split(':')[0];
  }

  public static getApiType(url: string): 'internal' | 'external' {
    for (const route of EXTERNAL_API_ROUTES) {
      if (url.startsWith(route)) {
        return 'external';
      }
    }
    return 'internal';
  }

  public static getRatio<T>({ ratioOfA, valueOfA, valueOfB }: { ratioOfA: number; valueOfA: T; valueOfB: T }): T {
    const randomValue = Math.floor(Math.random() * 100);
    const position = randomValue % 100;
    return position < ratioOfA ? valueOfA : valueOfB;
  }

  public static getErrorDetails(error: unknown): string {
    if (error === null) {
      return 'An unknown error occurred';
    }
    if (typeof error === 'string') {
      return Utils.extractHtml(error) ?? error;
    }

    if (typeof error === 'object') {
      const err = error as { messages?: unknown; message?: string };

      if (err.messages !== undefined) {
        if (_.isObject(err.messages) && !Array.isArray(err.messages)) {
          return Object.entries(err.messages as Record<string, unknown>)
            .map(([field, msg]) => `${field} - ${Array.isArray(msg) ? msg.join(', ') : msg}`)
            .join(' | ');
        }
        if (Array.isArray(err.messages)) {
          return err.messages.join(' | ');
        }
        return String(err.messages);
      }

      if (err.message) {
        return Utils.extractHtml(err.message) ?? err.message;
      }
    }

    return String(error);
  }

  public static extractHtml(value: string): string | null {
    if (!value.trim().startsWith('<')) {
      return null;
    }
    const match = value.match(/<title[^>]*>(.*?)<\/title>/i);
    return (
      match?.[1]?.trim() ??
      value
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
  }
}
