import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import FetchBureauReport, { FetchBureauReportRequestDataType, FetchBureauReportResponseDataType } from './FetchReport';
import MonitoringService from 'App/Services/MonitoringService';
import { BureauServiceStepEnum } from './contracts/enums';
import BureauServiceRequestResponseLog from 'App/Models/BureauServiceRequestResponseLog';
import { BureauServiceStatusEnum } from 'Contracts/enums/Bureau';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Utils from 'App/Utils/Utils';
import { SuccessType } from 'Contracts/types/Core';
import _ from 'lodash';
import FetchBureauSummary, {
  FetchBureauSummaryRequestDataType,
  FetchBureauSummaryResponseDataType,
  FetchBureauSummaryResponseType,
} from './FetchBureauSummary';
import ResetMobileService, { ResetMobileRequestDataType } from './DataReset/MobileReset';
import Mobile from 'App/Models/Mobile';
import FetchExistingBureauReport, {
  FetchExistingBureauReportRequestDataType,
  FetchExistingBureauReportResponseDataType,
} from './FetchExistingReport';

const BureauServiceMonitoringCodeMapping = {
  [BureauServiceStepEnum.FETCH_BUREAU]: MonitoringCode.FETCH_BUREAU,
  [BureauServiceStepEnum.FETCH_BUREAU_SUMMARY]: MonitoringCode.FETCH_BUREAU_SUMMARY,
  [BureauServiceStepEnum.DATA_RESET_MOBILE]: MonitoringCode.DATA_RESET_MOBILE,
  [BureauServiceStepEnum.FETCH_EXISTING_BUREAU]: MonitoringCode.FETCH_EXISTING_BUREAU,
};

class BureauApiService {
  private getMonitoringCode(code: BureauServiceStepEnum): MonitoringCode {
    return BureauServiceMonitoringCodeMapping[code];
  }

  private async storeError({
    customerId,
    step,
    request,
    error,
  }: {
    customerId: number;
    step: BureauServiceStepEnum;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any;
  }): Promise<void> {
    MonitoringService.logMetric({ code: this.getMonitoringCode(step), status: 'error', error });

    // Extract the actual error response from axios errors
    const errorDetails = error?.response?.data || error?.message || error;

    await BureauServiceRequestResponseLog.validateCreate({
      customerId,
      step,
      request,
      status: BureauServiceStatusEnum.FAILED,
      errorDetails: { error: errorDetails },
    });
  }

  public async fetchReport(
    customerId: number,
    data: FetchBureauReportRequestDataType,
  ): Promise<{ status: BureauServiceStatusEnum; data?: FetchBureauReportResponseDataType }> {
    const step = BureauServiceStepEnum.FETCH_BUREAU;
    try {
      const fetchBureauService = new FetchBureauReport();
      const fetchBureauResponse = await fetchBureauService.call(data);
      const response = fetchBureauResponse.response;

      await BureauServiceRequestResponseLog.validateCreate({
        customerId,
        step,
        request: data,
        response,
        status: response?.success ? BureauServiceStatusEnum.SUCCESS : BureauServiceStatusEnum.FAILED,
        responseTime: fetchBureauResponse.responseTime,
      });

      if (response?.success) {
        MonitoringService.logMetric({
          code: this.getMonitoringCode(step),
          responseTime: fetchBureauResponse.responseTime,
          status: 'success',
        });

        return { status: BureauServiceStatusEnum.SUCCESS, data: response.data };
      }

      MonitoringService.logMetric({
        code: this.getMonitoringCode(step),
        responseTime: fetchBureauResponse.responseTime,
        status: 'error',
        error: response,
        response,
      });

      return { status: BureauServiceStatusEnum.FAILED };
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request: data,
        error,
      });
      return { status: BureauServiceStatusEnum.FAILED };
    }
  }

  public async fetchExistingReport(
    customerId: number,
    data: FetchExistingBureauReportRequestDataType,
  ): Promise<{ status: BureauServiceStatusEnum; data?: FetchExistingBureauReportResponseDataType }> {
    const step = BureauServiceStepEnum.FETCH_EXISTING_BUREAU;

    try {
      const fetchExistingBureauService = new FetchExistingBureauReport();
      const fetchExistingBureauResponse = await fetchExistingBureauService.call(data);
      const response = fetchExistingBureauResponse.response;

      await BureauServiceRequestResponseLog.validateCreate({
        customerId,
        step,
        request: data,
        response,
        status: response?.success ? BureauServiceStatusEnum.SUCCESS : BureauServiceStatusEnum.FAILED,
        responseTime: fetchExistingBureauResponse.responseTime,
      });

      if (response?.success) {
        MonitoringService.logMetric({
          code: this.getMonitoringCode(step),
          responseTime: fetchExistingBureauResponse.responseTime,
          status: 'success',
        });

        return { status: BureauServiceStatusEnum.SUCCESS, data: response.data };
      }

      MonitoringService.logMetric({
        code: this.getMonitoringCode(step),
        responseTime: fetchExistingBureauResponse.responseTime,
        status: 'error',
        error: response,
        response,
      });

      return { status: BureauServiceStatusEnum.FAILED };
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request: data,
        error,
      });
      return { status: BureauServiceStatusEnum.FAILED };
    }
  }

  public async resetMobile({
    customerId,
    mobile,
    newMobile,
  }: {
    customerId: number;
    mobile: number;
    newMobile: number;
  }): Promise<SuccessType> {
    if (Utils.isProduction()) {
      throw new UnProcessableException('Reset Mobile Not Allowed On Production.');
    }
    const step = BureauServiceStepEnum.DATA_RESET_MOBILE;
    const requestData: ResetMobileRequestDataType = {
      mobile,
      newMobile,
    };

    try {
      const resetMobileService = new ResetMobileService();
      const data = await resetMobileService.call(requestData);
      const response = data.response;

      await BureauServiceRequestResponseLog.create({
        customerId,
        step,
        request: requestData,
        response,
        status: response?.success ? BureauServiceStatusEnum.SUCCESS : BureauServiceStatusEnum.FAILED,
        responseTime: data.responseTime,
      });

      if (response?.success) {
        MonitoringService.logMetric({
          code: this.getMonitoringCode(step),
          responseTime: data.responseTime,
          status: 'success',
        });

        return { success: response?.success };
      }

      MonitoringService.logMetric({
        code: this.getMonitoringCode(step),
        responseTime: data.responseTime,
        status: 'error',
        error: response,
      });

      return { success: false };
    } catch (error) {
      await this.storeError({
        customerId,
        step,
        request: requestData,
        error,
      });
      return { success: false };
    }
  }

  public async getBureauSummary(
    customerId: number,
    mobile?: number,
  ): Promise<FetchBureauSummaryResponseDataType | null> {
    if (!mobile) {
      const mobileDetails = await Mobile.findBy('customerId', customerId);
      mobile = mobileDetails?.mobile;
    }

    if (!mobile) {
      throw new UnProcessableException('Mobile details not found for customer');
    }

    const request: FetchBureauSummaryRequestDataType = {
      mobile,
    };

    const response = await this.fetchBureauSummary(customerId, request);

    if (response.success) {
      return response.data as FetchBureauSummaryResponseDataType;
    } else {
      return null;
    }
  }

  public async fetchBureauSummary(
    customerId: number,
    request: FetchBureauSummaryRequestDataType,
  ): Promise<FetchBureauSummaryResponseType> {
    const step = BureauServiceStepEnum.FETCH_BUREAU_SUMMARY;
    try {
      const fetchBureauSummaryService = new FetchBureauSummary();
      const data = await fetchBureauSummaryService.call(request);
      const response = data.response;
      await BureauServiceRequestResponseLog.validateCreate({
        customerId,
        step,
        request: request,
        response: response,
        status: response?.success ? BureauServiceStatusEnum.SUCCESS : BureauServiceStatusEnum.FAILED,
        responseTime: data.responseTime,
      });

      MonitoringService.logMetric({
        code: this.getMonitoringCode(step),
        responseTime: data.responseTime,
        status: 'success',
      });
      return response as unknown as FetchBureauSummaryResponseType;
    } catch (error) {
      const errorDetails =
        error.messages && _.isObject(error.messages)
          ? Object.entries(error.messages)
              .map((msg) => msg.join(' - '))
              .join(',')
          : error.messages || error.message || error;

      MonitoringService.logMetric({ code: this.getMonitoringCode(step), status: 'error', error });

      await BureauServiceRequestResponseLog.validateCreate({
        customerId,
        step,
        request: request,
        status: BureauServiceStatusEnum.FAILED,
        errorDetails: { errorDetails },
      });

      return {
        success: false,
        message: errorDetails,
      };
    }
  }
}

export default new BureauApiService();
