import { DateTime } from 'luxon';
import { BureauProviderEnum } from 'Contracts/enums/Core';
import BureauReport from 'App/Models/BureauReport';
import Mobile from 'App/Models/Mobile';
import CustomerService from './CustomerService';
import Event from '@ioc:Adonis/Core/Event';
import { BureauReportDataType, BureauReportFetchInterval } from 'Contracts/types/Bureau';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import _ from 'lodash';
import {
  BureauApiVersionEnum,
  BureauReportTypeEnum,
  BureauReportUpdateAction,
  BureauServiceStatusEnum,
} from 'Contracts/enums/Bureau';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import BureauApiService from 'App/Libraries/BureauApiService';
import {
  FetchBureauReportRequestDataType,
  FetchBureauReportResponseDataType,
} from 'App/Libraries/BureauApiService/FetchReport';
import Env from '@ioc:Adonis/Core/Env';
import CounterService from './CounterService';

export type UpdateBureauPayloadType = {
  mobile: number;
  type: BureauReportTypeEnum;
  fetchDate: DateTime;
  report: BureauReportDataType;
  bureauProvider: BureauProviderEnum;
};

export type UpdateBureauResponseType = {
  success: boolean;
  message?: string;
};

class BureauService {
  public async handleBureauReportFromCallback(payload: UpdateBureauPayloadType): Promise<UpdateBureauResponseType> {
    try {
      const mobile = await Mobile.findOneBy({ mobile: payload.mobile });
      if (!mobile) {
        throw new UnProcessableException('Customer not found');
      }
      const customer = await CustomerService.getCustomer({ mobile });

      await this.storeOrUpdateBureauReport({
        report: payload.report,
        customerId: customer.id,
        fetchDate: payload.fetchDate,
        type: payload.type,
        bureauProvider: payload.bureauProvider,
      });

      return { success: true };
    } catch (error) {
      const errorDetails =
        error.messages && _.isObject(error.messages)
          ? Object.entries(error.messages)
              .map((msg) => msg.join(' - '))
              .join(',')
          : error.messages || error.message || error;

      return {
        success: false,
        message: errorDetails,
      };
    }
  }

  public async storeOrUpdateBureauReport({
    action,
    report,
    customerId,
    fetchDate,
    type,
    bureauProvider,
  }: {
    action?: BureauReportUpdateAction;
    report?: BureauReportDataType;
    customerId: number;
    fetchDate: DateTime;
    type: BureauReportTypeEnum;
    bureauProvider: BureauProviderEnum;
  }): Promise<BureauReport | null> {
    if (!action) {
      const existingBureau = await BureauReport.findOneBy({ customerId });
      action = existingBureau ? BureauReportUpdateAction.UPDATE : BureauReportUpdateAction.CREATE;
    }

    let customerBureauReport = null;

    if (action === BureauReportUpdateAction.CREATE) {
      customerBureauReport = await BureauReport.validateCreate({
        customerId,
        report,
        type,
        fetchDate,
        refreshDate: fetchDate,
        isCrif: bureauProvider === BureauProviderEnum.CRIF,
      });
      Event.emit('clevertap:bureau_update', {
        customerId,
      });
    } else {
      customerBureauReport = await BureauReport.updateOneBy(
        { customerId },
        {
          report,
          type,
          fetchDate,
          refreshDate: fetchDate,
          isCrif: bureauProvider === BureauProviderEnum.CRIF,
        },
      );
      Event.emit('clevertap:bureau_update', {
        customerId,
      });
    }

    await Customer.validateUpdate(customerId, { bureauReportType: type });

    return customerBureauReport;
  }

  public async fetchBureauReport({
    customerId,
    mobile,
    customer,
  }: {
    customerId: number;
    mobile?: number;
    customer?: Customer;
  }): Promise<FetchBureauReportResponseDataType | undefined> {
    if (!customer) {
      customer = (await Customer.find(customerId)) as Customer;
    }

    if (!customer) {
      throw new UnProcessableException('Customer not found');
    }

    if (!mobile) {
      await customer.load('mobile');
      mobile = customer.mobile?.mobile;
    }

    const apiVersion = await this.getApiVersion();

    const payload: FetchBureauReportRequestDataType = {
      firstName: customer.firstName as string,
      lastName: Utils.getCustomerLastName(customer.lastName, customer.fullName, true),
      mobile,
      pan: customer.pan,
      birthDate: customer.birthDate?.toFormat('dd-MM-yyyy'),
      interval: BureauReportFetchInterval,
      apiVersion,
      consent: true,
      consentData: {
        customerId,
      },
    };

    const { status, data } = await BureauApiService.fetchReport(customerId, payload);

    if (status === BureauServiceStatusEnum.SUCCESS) {
      return data;
    }

    return;
  }

  private async getApiVersion(): Promise<BureauApiVersionEnum> {
    const crifApiVersionV2Percent = Number(Env.get('CRIF_API_VERSION_V2_PERCENT', 0));

    if (!crifApiVersionV2Percent || crifApiVersionV2Percent < 0 || crifApiVersionV2Percent > 100) {
      return BureauApiVersionEnum.V1;
    }

    const meta = { type: 'CRIF_API_VERSION_V2_RATIO' };
    let counter = await CounterService.get(meta);

    const position = counter % 100;

    counter += 1;
    await CounterService.set(meta, counter);

    return position <= crifApiVersionV2Percent ? BureauApiVersionEnum.V2 : BureauApiVersionEnum.V1;
  }
}

export default new BureauService();
