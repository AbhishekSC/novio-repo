import BadRequestException from 'App/Exceptions/BadRequestException';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import Utils from 'App/Utils/Utils';
import {
  AdminReportEnum,
  CustomerDcbSummaryReportTypeEnum,
  CustomerSbmSummaryReportTypeEnum,
  LeadReportDateFilterTypeEnum,
} from 'Contracts/enums/AdminReport';
import { SuccessType } from 'Contracts/types/Core';
import AdminReportDownloadLog from 'App/Models/AdminReportDownloadLog';
import AdminReportDownloadLogService from './AdminReportDownloadLogService';
import Event from '@ioc:Adonis/Core/Event';
import { DateTime } from 'luxon';
import { LenderEnum } from '../../contracts/enums/Lender';

export type CreateReportType = {
  fromDate?: string;
  toDate?: string;
  adminId: number;
  type: AdminReportEnum;
  customerCode?: string;
  customerMobileNumber?: number;
  airpayId?: number;
  isComplimentaryValuePack?: boolean;
  welcomeOfferPromoCode?: string;
  spenseWebhookName?: string;
  dcbSpenseWebhookName?: string;
  customerName?: string;
  customerSbmSummaryReportType?: CustomerSbmSummaryReportTypeEnum;
  customerDcbSummaryReportType?: CustomerDcbSummaryReportTypeEnum;
  lender?: LenderEnum;
  dateFilterType?: LeadReportDateFilterTypeEnum;
  transactionId?: number;
};

export type RequestReportType = {
  fromDate?: string;
  toDate?: string;
  adminId: number;
  customerCode?: string;
  customerMobileNumber?: number;
  airpayId?: number;
  isComplimentaryValuePack?: boolean;
  welcomeOfferPromoCode?: string;
  spenseWebhookName?: string;
  dcbSpenseWebhookName?: string;
  customerName?: string;
  customerSbmSummaryReportType?: CustomerSbmSummaryReportTypeEnum;
  customerDcbSummaryReportType?: CustomerDcbSummaryReportTypeEnum;
  lender?: LenderEnum;
  dateFilterType?: LeadReportDateFilterTypeEnum;
  transactionId?: number;
};

class AdminReportsServiceService {
  public async generateOnboardingReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_ONBOARDING,
    });

    Event.emit('generate:customer-onboarding-report', createReportRequest);

    return { success: true };
  }

  public generateCreditScoreReport(reportRequest: RequestReportType): SuccessType {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CREDIT_SCORE,
    });

    Event.emit('generate:credit-score-report', createReportRequest);
    return { success: true };
  }

  public generateCreditCardsReport(reportRequest: RequestReportType): SuccessType {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CREDIT_CARDS,
    });

    Event.emit('generate:credit-cards-report', createReportRequest);
    return { success: true };
  }

  public generateCustomerListingReport(reportRequest: RequestReportType): SuccessType {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_LISTING,
    });

    Event.emit('generate:customer-listing-report', createReportRequest);
    return { success: true };
  }

  public async fetchReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async fetchCustomerReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async fetchSbmCustomerWelcomeOfferReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async fetchSpenseCallbackReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async fetchSbmCustomerSbmSummaryReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async fetchSbmCustomerTransactionsLedgerReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async fetchDcbCustomerTransactionsLedgerReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  private checkInputData(reportRequest: RequestReportType): RequestReportType {
    if (
      !reportRequest ||
      Utils.isEmptyObject(reportRequest) ||
      ((!reportRequest.fromDate || !reportRequest.toDate) && !reportRequest.customerCode)
    ) {
      throw new BadRequestException('All fields are required');
    }

    if (!reportRequest.adminId) {
      throw new UnProcessableException('Internal error');
    }

    return reportRequest;
  }

  public generateValuePacksReport(reportRequest: RequestReportType): SuccessType {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.VALUE_PACKS,
    });
    Event.emit('generate:value-pack-report', createReportRequest);
    return { success: true };
  }

  public async generateCustomerValuePacksReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_VALUE_PACKS,
    });
    Event.emit('generate:customer-value-pack-report', createReportRequest);
    return { success: true };
  }

  public async generateSbmCustomerWelcomeOfferReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.SBM_WELCOME_OFFER,
    });
    Event.emit('generate:sbm-welcome-offer-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async generateSpenseCallbackReport(reportRequest: RequestReportType): Promise<SuccessType> {
    if (reportRequest.fromDate && reportRequest.toDate) {
      const diffInDays = DateTime.fromFormat(reportRequest.toDate, 'yyyy-MM-dd').diff(
        DateTime.fromFormat(reportRequest.fromDate, 'yyyy-MM-dd'),
        'days',
      ).days;

      if (!reportRequest.spenseWebhookName && diffInDays > 7) {
        throw new UnProcessableException('Please select webhook name to generate report for more than 7 days');
      }
      if (reportRequest.spenseWebhookName && diffInDays > 30) {
        throw new UnProcessableException('Date range cannot exceed 30 days');
      }
    }

    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.SPENSE_CALLBACK_REPORT,
    });
    Event.emit('generate:spense-callback-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async generateDcbSpenseCallbackReport(reportRequest: RequestReportType): Promise<SuccessType> {
    if (reportRequest.fromDate && reportRequest.toDate) {
      const diffInDays = DateTime.fromFormat(reportRequest.toDate, 'yyyy-MM-dd').diff(
        DateTime.fromFormat(reportRequest.fromDate, 'yyyy-MM-dd'),
        'days',
      ).days;

      if (!reportRequest.dcbSpenseWebhookName && diffInDays > 7) {
        throw new UnProcessableException('Please select webhook name to generate report for more than 7 days');
      }
      if (reportRequest.dcbSpenseWebhookName && diffInDays > 30) {
        throw new UnProcessableException('Date range cannot exceed 30 days');
      }
    }

    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.DCB_SPENSE_CALLBACK_REPORT,
    });
    Event.emit('generate:dcb-spense-callback-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async fetchDcbSpenseCallbackReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async generateCustomerSbmSummaryReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_SBM_SUMMARY,
    });
    Event.emit('generate:customer-sbm-summary-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async generateCustomerSbmTransactionLedgerReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_SBM_TRANSACTION_LEDGER,
    });
    Event.emit('generate:customer-sbm-transaction-ledger-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async generateCustomerRewardsReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.REWARDS,
    });
    Event.emit('generate:customer-reward-report', createReportRequest);
    return { success: true };
  }

  public async generateCustomerDcbSummaryReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_DCB_SUMMARY,
    });
    Event.emit('generate:customer-dcb-summary-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async fetchCustomerDcbSummaryReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async generateCustomerDcbTransactionLedgerReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_DCB_TRANSACTION_LEDGER,
    });
    Event.emit('generate:customer-dcb-transaction-ledger-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async generateLeadReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.CUSTOMER_LEAD_REPORT,
    });
    Event.emit('generate:lead-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async fetchLeadReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async generateReferEarnReport({
    adminId,
    fromDate,
    toDate,
    customerCode,
    customerMobileNumber,
  }: {
    adminId: number;
    fromDate: string;
    toDate: string;
    customerCode?: string;
    customerMobileNumber?: string;
  }): Promise<SuccessType> {
    const createReportRequest: CreateReportType = {
      fromDate,
      toDate,
      customerCode,
      customerMobileNumber: customerMobileNumber ? parseInt(customerMobileNumber) : undefined,
      adminId,
      type: AdminReportEnum.REFER_EARN_REPORT,
    };
    Event.emit('generate:refer-earn-report', createReportRequest);
    return { success: true };
  }

  public async fetchReferEarnReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }

  public async generateOnArrivalReport(reportRequest: RequestReportType): Promise<SuccessType> {
    const createReportRequest = Object.assign({}, this.checkInputData(reportRequest), {
      type: AdminReportEnum.ONARRIVAL_REPORT,
    });
    Event.emit('generate:onarrival-report', createReportRequest);
    return {
      success: true,
    };
  }

  public async fetchOnArrivalReportLogs(
    adminId: number,
    type: AdminReportEnum,
    { page, limit = 10 }: { page: number; limit?: number },
  ): Promise<AdminReportDownloadLog[]> {
    return AdminReportDownloadLogService.fetchReportLogs({ adminId, type, page, limit });
  }
}

export default new AdminReportsServiceService();
