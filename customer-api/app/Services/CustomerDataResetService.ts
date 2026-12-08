import HttpContext, { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Application from '@ioc:Adonis/Core/Application';

import { DateTime } from 'luxon';
import path from 'path';
import fs from 'fs';

import Fake from 'App/Utils/Fake';
import Mobile from 'App/Models/Mobile';
import CustomerRegistration from 'App/Models/CustomerRegistration';
import Customer from 'App/Models/Customer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import { LenderEnum } from 'Contracts/enums/Lender';
import CreditCardVariant from 'App/Models/CreditCardVariant';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import { CreditCardNetworkEnum } from 'Contracts/enums/CreditCardNetworkEnum';
import { CustomerCreditCardSourceEnum } from 'Contracts/enums/CustomerCreditCard';

import Database from '@ioc:Adonis/Lucid/Database';
import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import BureauApiService from 'App/Libraries/BureauApiService';
import IobCustomerDetail from 'App/Models/IobCustomerDetail';

type DataResetAuth = {
  name: string;
  key: string;
};

enum CustomerDataResetStatusEnum {
  NOT_FOUND = 'not-found',
  DONE = 'done',
}

export enum CustomerBureauReportTypeEnum {
  CREATED = 'CREATED',
  UPDATED = 'UPDATED',
}

type CustomerDataDefaultResetType = {
  user: string;
  status: CustomerDataResetStatusEnum;
  time: DateTime;
};

type CustomerDataResetMobileType = CustomerDataDefaultResetType & {
  oldMobile: number;
  newMobile: number;
};

type CustomerDataResetPanType = CustomerDataDefaultResetType & {
  oldPan: string;
  newPan: string;
};

type CustomerDataResetEmailType = CustomerDataDefaultResetType & {
  oldEmail: string;
  newEmail: string;
};

type CustomerBureauReportType = CustomerDataDefaultResetType & {
  customerId: number;
  report: CustomerBureauReportTypeEnum;
};

type CustomerEnableSBM = CustomerDataDefaultResetType & {
  mobileList?: number[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  response: any;
};

export type CustomerDataResetLog =
  | CustomerDataResetMobileType
  | CustomerDataResetPanType
  | CustomerDataResetEmailType
  | CustomerBureauReportType
  | CustomerEnableSBM;

type CustomerDataResetRequest = {
  mobile?: number[];
  pan?: string[];
  email?: string[];
  resetBureauReport?: boolean;
};

export type CustomerDataResetResponse = {
  mobile?: CustomerDataResetLog[];
  pan?: CustomerDataResetLog[];
  email?: CustomerDataResetLog[];
};

export class CustomerDataResetService {
  private auth: DataResetAuth[];

  private getAuthFilePath(): string {
    return path.join(Application.appRoot, '/.data/data-reset-auth.json');
  }

  private async getAuth(): Promise<DataResetAuth[]> {
    try {
      if (this.auth === undefined) {
        this.auth = (await import(this.getAuthFilePath())).default;
      }
      return this.auth;
    } catch (error) {
      throw new Error('Unable to read data reset auth users.');
    }
  }

  private ctx(): HttpContextContract {
    return HttpContext.get() as HttpContextContract;
  }

  public async checkAuth(): Promise<boolean> {
    const ctx = this.ctx();
    if (!ctx) {
      return false;
    }

    const apiKey = ctx.request.header('x-api-key');
    if (!apiKey) {
      return false;
    }

    const auth = await this.getAuth();
    const validUser = auth.find((user) => user.key === apiKey);
    if (!validUser) {
      return false;
    }

    ctx.request.updateBody({ ...ctx.request.all(), meta: { user: validUser } });

    return true;
  }

  public async resetCustomerData(values: CustomerDataResetRequest): Promise<CustomerDataResetResponse> {
    const response: CustomerDataResetResponse = {};
    try {
      if (values.mobile) {
        response.mobile = await this.resetMobile(values.mobile);
      }
      if (values.pan) {
        response.pan = await this.resetPan(values.pan);
      }
      if (values.email) {
        response.email = await this.resetEmail(values.email);
      }
    } catch (error) {}
    return response;
  }

  private async resetMobile(mobiles: number[]): Promise<CustomerDataResetLog[]> {
    const userName = this.ctx().request.body().meta.user.name;
    const logs: CustomerDataResetLog[] = [];
    for (const mobile of mobiles) {
      const mobileCount = await Promise.all([
        CustomerRegistration.count({ mobile }),
        Mobile.count({ mobile }),
        SbmCustomerDetail.count({ mobile }),
        DcbCustomerDetail.count({ mobile }),
        YesBankCustomerDetail.count({ mobile }),
        IobCustomerDetail.count({ mobile }),
      ]);

      const shouldResetData = mobileCount.every((count) => count <= 0);

      if (shouldResetData) {
        const log: CustomerDataResetLog = {
          user: userName,
          status: CustomerDataResetStatusEnum.NOT_FOUND,
          oldMobile: mobile,
          newMobile: mobile,
          time: DateTime.local(),
        };
        logs.push(log);
        await this.log(log);
        continue;
      }

      const newMobile = await this.getRandomMobile();
      const mobileRecord = await Mobile.findOneBy({ mobile });

      await Promise.all([
        CustomerRegistration.query().where({ mobile }).update({ mobile: newMobile }),
        Mobile.query().where({ mobile }).update({ mobile: newMobile }),
        SbmCustomerDetail.query().where({ mobile }).update({ mobile: newMobile }),
        DcbCustomerDetail.query().where({ mobile }).update({ mobile: newMobile }),
        UnregisteredCustomer.query().delete().where({ mobile }),
        YesBankCustomerDetail.query().where({ mobile }).update({ mobile: newMobile }),
        IobCustomerDetail.query().where({ mobile }).update({ mobile: newMobile }),
      ]);

      //Reset mobile in bureau Service
      await BureauApiService.resetMobile({ customerId: mobileRecord?.customerId as number, mobile, newMobile });

      const log: CustomerDataResetLog = {
        user: userName,
        status: CustomerDataResetStatusEnum.DONE,
        oldMobile: mobile,
        newMobile,
        time: DateTime.local(),
      };
      logs.push(log);
      await this.log(log);
    }
    return logs;
  }

  public async getRandomMobile(): Promise<number> {
    let mobile;
    let count;
    do {
      mobile = Fake.mobile();
      count = await CustomerRegistration.count({ mobile });
      count += await Mobile.count({ mobile });
      count += await SbmCustomerDetail.count({ mobile });
    } while (count > 0);
    return mobile;
  }

  private async resetPan(pans: string[]): Promise<CustomerDataResetLog[]> {
    const userName: string = this.ctx().request.body().meta.user.name;
    const logs: CustomerDataResetLog[] = [];
    for (const pan of pans) {
      const panCount = await Promise.all([CustomerRegistration.count({ pan }), Customer.count({ pan })]);

      if (panCount.every((count) => count <= 0)) {
        const log: CustomerDataResetLog = {
          user: userName,
          status: CustomerDataResetStatusEnum.NOT_FOUND,
          oldPan: pan,
          newPan: pan,
          time: DateTime.local(),
        };
        logs.push(log);
        await this.log(log, this.getLogFilePath());
        continue;
      }

      const newPan = await this.getRandomPan();
      await Promise.all([
        CustomerRegistration.query().where({ pan }).update({ pan: newPan }),
        Customer.query().where({ pan }).update({ pan: newPan }),
      ]);

      const log: CustomerDataResetLog = {
        user: userName,
        status: CustomerDataResetStatusEnum.DONE,
        oldPan: pan,
        newPan,
        time: DateTime.local(),
      };
      logs.push(log);
      await this.log(log);
    }
    return logs;
  }

  public async getRandomPan(): Promise<string> {
    let pan;
    let count;
    do {
      pan = Fake.pan();
      count = await CustomerRegistration.count({ pan });
      count += await Customer.count({ pan });
    } while (count > 0);
    return pan;
  }

  private async resetEmail(emails: string[]): Promise<CustomerDataResetLog[]> {
    const userName: string = this.ctx().request.body().meta.user.name;
    const logs: CustomerDataResetLog[] = [];
    for (const email of emails) {
      const emailCount = await Promise.all([
        Customer.count({ email }),
        SbmCustomerDetail.count({ email }),
        DcbCustomerDetail.count({ email }),
      ]);

      if (emailCount.every((count) => count <= 0)) {
        const log: CustomerDataResetLog = {
          user: userName,
          status: CustomerDataResetStatusEnum.NOT_FOUND,
          oldEmail: email,
          newEmail: email,
          time: DateTime.local(),
        };
        logs.push(log);
        await this.log(log, this.getLogFilePath());
        continue;
      }

      const newEmail = await this.getRandomEmail();
      await Promise.all([
        Customer.query().where({ email }).update({ email: newEmail }),
        SbmCustomerDetail.query().where({ email }).update({ email: newEmail }),
        DcbCustomerDetail.query().where({ email }).update({ email: newEmail }),
      ]);

      const log: CustomerDataResetLog = {
        user: userName,
        status: CustomerDataResetStatusEnum.DONE,
        oldEmail: email,
        newEmail: newEmail,
        time: DateTime.local(),
      };
      logs.push(log);
      await this.log(log);
    }
    return logs;
  }

  public async getRandomEmail(): Promise<string> {
    let email;
    let count;
    do {
      email = Fake.email();
      count = await Customer.count({ email });
      count += await SbmCustomerDetail.count({ email });
      count += await DcbCustomerDetail.count({ email });
    } while (count > 0);
    return email;
  }

  public async enableSbm({ mobiles }: { mobiles?: number[] }): Promise<CustomerDataResetLog> {
    const userName = this.ctx().request.body().meta.user.name;

    if (!mobiles?.length) {
      throw new Error('Provide mobile list');
    }

    const response = await Database.rawQuery(`
      UPDATE
        ${Customer.table} AS C
        SET show_sbm = true
      FROM ${Mobile.table} M
      WHERE
        ${Mobile.queryColumn('customerId', 'M')} = ${Customer.queryColumn('id', 'C')}
        AND ${Mobile.queryColumn('mobile', 'M')} IN ('${mobiles.join("','")}')
      `);

    const log: CustomerDataResetLog = {
      user: userName,
      mobileList: mobiles,
      response: response?.row_count,
      status: CustomerDataResetStatusEnum.DONE,
      time: DateTime.local(),
    };
    await this.log(log);
    return log;
  }

  private async log(entry: CustomerDataResetLog, path = this.getLogFilePath()): Promise<void> {
    const logs = await this.getLogs(path);
    logs.unshift(entry);
    logs.splice(1000);
    await fs.promises.writeFile(path, JSON.stringify(logs).replace(/},{/g, '},\n{'), {
      encoding: 'utf8',
    });
  }

  public async getLogs(path = this.getLogFilePath()): Promise<CustomerDataResetLog[]> {
    try {
      return (await import(path)).default;
    } catch (e) {
      return [];
    }
  }

  private getLogFilePath(): string {
    return path.join(Application.appRoot, '/.data/customer-data-reset-logs.json');
  }

  public async issueSbmCard(mobile: number): Promise<{ success: boolean; response: Record<string, unknown>[] }> {
    const customerMobile = await Mobile.findOneBy({ mobile });
    if (!customerMobile) {
      throw new Error('Mobile does not exist');
    }
    await customerMobile.load('customer');
    let response: Record<string, unknown>[] = [];
    if (customerMobile?.customer?.showDcb) {
      response = await DcbCustomerDetail.query().where({ mobile, customerId: customerMobile.customerId }).update({
        status: CredilioGildStatusEnum.CARD_ISSUED,
        subStatus: null,
        cardIssued: true,
        isVirtualCardActivated: true,
        virtualCardActivationDate: DateTime.now(),
      });

      const lenderId = LenderEnum.DCB_NOVIO;
      const variant = await CreditCardVariant.findOneBy({ lenderId });
      await CustomerCreditCard.validateCreate({
        customerId: customerMobile.customerId,
        lenderId,
        isVerified: true,
        isDeleted: false,
        creditCardVariantId: variant?.id,
        creditCardNetworkId: CreditCardNetworkEnum.RUPAY,
        meta: { source: CustomerCreditCardSourceEnum.NOVIO },
      });
    } else {
      response = await SbmCustomerDetail.query().where({ mobile, customerId: customerMobile.customerId }).update({
        status: CredilioGildStatusEnum.CARD_ISSUED,
        subStatus: null,
        cardIssued: true,
        isVirtualCardActivated: true,
        virtualCardActivationDate: DateTime.now(),
      });

      const lenderId = LenderEnum.CREDILIO_GILD;
      const variant = await CreditCardVariant.findOneBy({ lenderId });
      await CustomerCreditCard.validateCreate({
        customerId: customerMobile.customerId,
        lenderId,
        isVerified: true,
        isDeleted: false,
        creditCardVariantId: variant?.id,
        creditCardNetworkId: CreditCardNetworkEnum.RUPAY,
        meta: { source: CustomerCreditCardSourceEnum.NOVIO },
      });
    }

    return { success: true, response };
  }
}

export default new CustomerDataResetService();
