import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import { Logger } from '@poppinss/cliui/build/src/Logger';
import Database from '@ioc:Adonis/Lucid/Database';
import _ from 'lodash';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';
import IobApplicationLog from 'App/Models/IobApplicationLog';
import IobRequestResponseLog from 'App/Models/IobRequestResponseLog';
import IobVkycWebhookLog from 'App/Models/IobVkycWebhookLog';

export type IobApplicationLogType = {
  customerId: number;
  iobCustomerDetailId: number;
};

type PayloadType = { iobApplicationLogId: number };

export const IOB_PURGE_KEYS = [
  'middleName',
  'eduQualification',
  'mobile',
  'addressLine1',
  'nomineeRegNum',
  'billingDate',
  'nreFlag',
  'panNo',
  'relatedToPEPerson',
  'mobileNo',
  'occupationCode',
  'monthlyIncome',
  'incomeSource',
  'cityCode',
  'motherMaidenName',
  'nameOfOrg',
  'dateOfBirth',
  'lastName',
  'maritalStatus',
  'salutation',
  'aadharDetails',
  'nomineeCountry',
  'residencePincode',
  'customerMobileNumber',
  'gender',
  'nre',
  'nomineeRelationType',
  'socialStatus',
  'employmentStatus',
  'guardianCountry',
  'idProof',
  'occupationType',
  'remarks',
  'negativeScreeningResult',
  'riskProfilingResult',
  'fatherName',
  'cardNumber',
  'custAccIfsc',
  'custDetails',
  'bankDetails',
  'name',
  'panStatus',
  'aadhaarNumber',
  'address',
  'encryptedUrl',
  'Aadhaarno',
  'photo',
  'pan',
  'localData',
  'BankInfo',
  'networth',
  'motherName',
  'occupation',
  'spouseName',
  'nationality',
  'annualIncome',
  'nameAsPerPan',
  'nameAsperAadhar',
  'city',
  'state',
  'pincode',
  'country',
  'address1',
  'address2',
  'stateCode',
  'countryCode',
  'addressLine2',
  'fatherFirstName',
  'motherFirstName',
  'residingCountry',
  'telephoneMobile',
  'fatherLastName',
  'motherLastName',
  'motherMiddleName',
  'fatherMiddleName',
  'revenue',
  'voterId',
  'organizationName',
  'aadhaarNo',
  'Aadharno',
  'aadharNo',
  'telephoneResidence',
  'branchCode',
  'firstName',
  'guardianFirstName',
  'guardianMiddleName',
  'guardianLastName',
  'guardianName',
  'drivingLicenseNo',
  'gstn',
  'landlineNo',
  'telephoneOffice',
  'option',
  'customerDob',
  'customerName',
  'custAccNo',
  'amount',
  'UidData',
  'Pan',
  'dob',
  'fathername',
  'politicallyExposedPerson',
  'CustName',
  'CustDOB',
  'idProofNo',
  'custNetworth',
  'drivingLicense',
  'totalIncome',
  'gstno',
  'district',
  'passportNo',
  'form60',
  'pcountryCode',
  'pdistrict',
  'pstateCode',
  'paddress1',
  'paddress2',
  'paddress3',
  'pcityCode',
  'accountName',
  'nomineeName',
  'nomineeAddr2',
  'nomineeAddr1',
  'nomineeBirthDate',
  'accountShortName',
  'nomineePostalCode',
  'Addr2',
  'NomineeContactInfo',
  'NomineeBirthDt',
  'NomineeName',
] as const;

class IobCreditCardDataPurgeQueue extends BaseKafkaQueue<PayloadType> {
  private logger = new Logger();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ iobApplicationLogId }: any, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await IobApplicationLog.validateUpdate(iobApplicationLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
    });
  }

  public async send(options: IobApplicationLogType): Promise<void> {
    const iobApplicationLog = await IobApplicationLog.validateCreate(options);
    try {
      await this.add({ iobApplicationLogId: iobApplicationLog.id });
    } catch (error) {
      await this.storeError({ iobApplicationLogId: iobApplicationLog.id }, error);
    }
  }

  public async process({ iobApplicationLogId }: PayloadType): Promise<boolean> {
    const iobApplicationLog = await IobApplicationLog.find(iobApplicationLogId);
    if (!iobApplicationLog) {
      return false;
    }

    try {
      const iobCustomerDetail = await IobCustomerDetail.findOneBy({ customerId: iobApplicationLog.customerId });
      if (!iobCustomerDetail) {
        throw 'Iob Application does not exist.';
      }

      await this.purgeData(iobCustomerDetail);

      iobApplicationLog.success = true;
      await iobApplicationLog.save();
      await IobCustomerDetail.validateUpdate(iobCustomerDetail.id, { isPurged: true });
      return true;
    } catch (error) {
      Object.assign(iobApplicationLog, {
        error: true,
        errorAt: DateTime.local(),
        errorDetails: error,
      });
      await iobApplicationLog.save();
      return false;
    }
  }

  public async purgeData(iobCustomerDetail: IobCustomerDetail): Promise<void> {
    const trx = await Database.connection('iob').transaction({
      isolationLevel: 'read uncommitted',
    });
    try {
      await IobCustomerDetail.query()
        .useTransaction(trx)
        .update({
          gender: 'PURGED',
          maritalStatus: 'PURGED',
          spouseName: 'PURGED',
          fatherName: 'PURGED',
          motherName: 'PURGED',
          religion: 'PURGED',
          socialStatus: 'PURGED',
          nomineeFullName: 'PURGED',
          nomineeBirthDate: null,
          relationshipWithNominee: 'PURGED',
          nameOnCard: 'PURGED',
          employmentType: 'PURGED',
          sourceOfIncome: 'PURGED',
          monthlySalary: null,
          annualIncome: null,
          highestQualification: 'PURGED',
          isPurged: true,
          nomineeAddress: this.purgeAddress(),
          permanentAddress: this.purgeAddress(),
          communicationAddress: this.purgeAddress(),
        })
        .where({ customerId: iobCustomerDetail.customerId });

      Object.assign(iobCustomerDetail.meta, {
        bankIfscCode: 'PURGED',
        cifCustomerId: null,
        maskedCardNumber: null,
        bankAccountNumber: null,
        bankAccountHolderName: 'PURGED',
      });
      await iobCustomerDetail.useTransaction(trx).save();

      this.logger.info(`Purged IOB PI data for customer : ${iobCustomerDetail.customerId}`);

      const logs = await IobRequestResponseLog.query()
        .where('customerId', iobCustomerDetail.customerId)
        .useTransaction(trx);

      await Promise.all(
        logs.map(async (log) => {
          log.request = this.purgeKeys(log.request, IOB_PURGE_KEYS);
          log.requestRaw = this.purgeJsonString(log.requestRaw, IOB_PURGE_KEYS);
          log.response = this.purgeKeys(log.response, IOB_PURGE_KEYS);
          log.responseRaw = this.purgeJsonString(log.responseRaw, IOB_PURGE_KEYS);

          await log.useTransaction(trx).save();
        }),
      );

      this.logger.info(`Purged Request Response Logs for customer: ${iobCustomerDetail.customerId}`);

      const vkycWebhookLogs = await IobVkycWebhookLog.query()
        .where('customerId', iobCustomerDetail.customerId)
        .useTransaction(trx);

      await Promise.all(
        vkycWebhookLogs.map(async (log) => {
          log.decryptedData = this.purgeKeys(log.decryptedData, IOB_PURGE_KEYS);
          await log.useTransaction(trx).save();
        }),
      );

      this.logger.info(`Purged VKYC Webhook Logs for customer: ${iobCustomerDetail.customerId}`);

      await trx.rawQuery(
        `
        UPDATE tbl_iob_razorpay_request_response_logs
        SET
            request = CASE
                WHEN step = 'CREATE_ORDER'
                THEN jsonb_set(request, '{bankAccount}', '"PURGED"', true)
                ELSE request
            END,

            request_raw = CASE
                WHEN step = 'CREATE_ORDER'
                THEN 'PURGED'
                ELSE request_raw
            END,

            response = CASE
                WHEN step = 'FETCH_PAYMENT'
                THEN response || '{
                "upi":"PURGED",
                "vpa":"PURGED",
                "bank":"PURGED",
                "contact":"PURGED"
                }'::jsonb
                ELSE response
            END,

            response_raw = CASE
                WHEN step = 'FETCH_PAYMENT'
                THEN 'PURGED'
                ELSE response_raw
            END,

            updated_at = NOW()

        WHERE customer_id = :customerId
            AND step IN ('CREATE_ORDER', 'FETCH_PAYMENT')
        `,
        {
          customerId: iobCustomerDetail.customerId,
        },
      );

      this.logger.info(`Purged Razorpay Request Response Logs for customer: ${iobCustomerDetail.customerId}`);

      await trx.commit();

      this.logger.info(`Changes commited for customer: ${iobCustomerDetail.customerId}`);
    } catch (error) {
      await trx.rollback();
      this.logger.error(error);
      this.logger.error(`Error in purging data for customer: ${iobCustomerDetail.customerId}`);
      throw error;
    }
  }

  public purgeAddress(): Record<string, unknown> {
    return {
      city: 'PURGED',
      state: 'PURGED',
      pincode: '999999',
      addressLine1: 'PURGED',
      addressLine2: 'PURGED',
    };
  }

  public purgeKeys<T>(value: T, keysToPurge: readonly string[]): T {
    if (value === null || value === undefined) {
      return value;
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.purgeKeys(item, keysToPurge)) as T;
    }

    if (typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      const result: Record<string, unknown> = {};

      for (const [key, val] of Object.entries(obj)) {
        if (keysToPurge.includes(key)) {
          result[key] = 'PURGED';
        } else {
          result[key] = this.purgeKeys(val, keysToPurge);
        }
      }

      return result as T;
    }

    return value;
  }

  private purgeJsonString(value: string, keys: readonly string[]): string {
    try {
      return JSON.stringify(this.purgeKeys(JSON.parse(value), keys));
    } catch {
      return value;
    }
  }
}

export default new IobCreditCardDataPurgeQueue();
