import { BaseKafkaQueue } from './BaseKafkaQueue';
import { ResponseTypeEnum } from 'Contracts/enums/ReportType';
import {
  AdminReportEnum,
  CustomerDcbSummaryReportTypeEnum,
  CustomerSbmSummaryReportTypeEnum,
  LeadReportDateFilterTypeEnum,
} from 'Contracts/enums/AdminReport';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';
import AdminReportDownloadLog from 'App/Models/AdminReportDownloadLog';
import DocumentService from 'App/Services/DocumentService';
import Database from '@ioc:Adonis/Lucid/Database';
import ReferEarnService from 'App/Services/Clickhouse/ReferEarnService';
import SpenseCallbackService from 'App/Services/Clickhouse/SpenseCallbackService';
import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import {
  AccountStatusEnum,
  BureauRatingEnum,
  BureauReportAccountTypeEnum,
  BureauReportTypeEnum,
} from 'Contracts/enums/Bureau';
import { AirpayPaymentStatusDisplayMapping, CustomerStatusEnum } from 'Contracts/enums/Customer';
import { CountType } from 'Contracts/types/Core';
import {
  FetchCreditCardsReportDataType,
  FetchCreditScoreReportDataType,
  FetchCustomerOnboardingReportDataType,
  FetchCustomerListingReportDataType,
  FetchValuePackReportDataType,
  FetchCustomerValuePackReportDataType,
  FetchSbmCustomerWelcomeOfferReportType,
  FetchSpenseCallbackReportType,
  FetchDcbSpenseCallbackReportType,
  FetchCustomerSbmTransactionLedgerType,
  FetchRewardReportDataType,
  FetchCustomerSbmSummaryReportType,
  FetchCustomerDcbTransactionLedgerType,
  FetchCustomerDcbSummaryReportType,
  FetchLeadReportType,
  FetchReferEarnReferralReportType,
} from 'App/Services/AdminReportDownloadLogService';
import { CreateReportType } from 'App/Services/AdminReportService';
import AdminService from 'App/Services/AdminService';
import BureauReportService from 'App/Services/BureauReportService';
import { BureauReportAccountType } from 'Contracts/constants/bureau';
import _ from 'lodash';
import CustomerCreditCard from 'App/Models/CustomerCreditCard';
import { CreditCardNetworkEnum } from 'Contracts/enums/CreditCardNetworkEnum';
import { LenderEnum } from 'Contracts/enums/Lender';
import CreditCardNetworkService from 'App/Services/CreditCardNetworkService';
import LenderService from 'App/Services/LenderService';
import CreditCardVariantService from 'App/Services/CreditCardVariantService';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';
import PaymentTransaction, { PaymentTransactionMetaType } from 'App/Models/PaymentTransaction';
import Mobile from 'App/Models/Mobile';
import IobCustomerDetailsNovio from 'App/Models/IobCustomerDetailsNovio';
import {
  AirpayTransactionPaymentStatusEnum,
  AirpayTransactionStatusEnum,
} from 'Contracts/enums/Airpay';
// Migrated to novio-reward-service — AirpayTransactionProductTypeEnum was
// only used by the now-retired fetchCustomerRewardReportDataOld() below.
// import { AirpayTransactionProductTypeEnum } from 'Contracts/enums/Airpay';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';
import { AirpayTransactionCallbackApiResponseType } from 'Contracts/types/Airpay';
import AirpayService from 'App/Services/PaymentGateway/AirpayService';
import { CustomerOnboardingDisplayStatusEnum } from 'Contracts/enums/Admin';
import { CustomerStatusAndStatusMapping } from 'Contracts/constants/Admin';
import CustomerReview from 'App/Models/CustomerReview';
import CustomerThriweUserMapping from 'App/Models/CustomerThriweUserMapping';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SbmCustomerWelcomeOffer from 'App/Models/SbmCustomerWelcomeOffer';
import { WelcomeOfferOptionsEnum } from 'Contracts/enums/WelcomeOffer';
import { CredilioGidStatusDisplayMapping } from 'Contracts/constants/Spense';
import {
  CredilioGildStatusEnum,
  CustomerSbmTransactionSubTypeEnum,
  CustomerSbmTransactionTypeEnum,
  SpenseGenderEnum,
} from 'Contracts/enums/SbmSpense';
import CustomerSbmSummary from 'App/Models/CustomerSbmSummary';
import CustomerSbmTransactionLedger from 'App/Models/CustomerSbmTransactionLedger';
// Migrated to novio-reward-service — CustomerReward/RewardsTransaction were
// only used by the now-retired fetchCustomerRewardReportDataOld() below.
// import CustomerReward from 'App/Models/CustomerReward';
// import RewardsTransaction from 'App/Models/RewardsTransaction';
import { RewardsStatusEnum, RewardStatusDisplayMapping } from 'Contracts/enums/Vouchers';
import VoucherMaster from 'App/Models/VoucherMaster';
import { ModelAttributes } from '@ioc:Adonis/Lucid/Orm';
import CustomerWalletService from 'App/Services/CustomerWalletService';
import RewardsService from 'App/Services/RewardsService';
import RewardServiceReadClient from 'App/Services/RewardServiceReadClient';
import CustomerDcbTransactionLedger from 'App/Models/CustomerDcbTransactionLedger';
import CustomerDcbSummary from 'App/Models/CustomerDcbSummary';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import DcbTimeline from 'App/Models/DcbTimeline';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import SbmCustomerOnboardingSummary from 'App/Models/SbmCustomerOnboardingSummary';
import DcbCustomerOnboardingSummary from 'App/Models/DcbCustomerOnboardingSummary';
import { PaymentGatewayEnum } from '../../contracts/enums/OnArrival';

const LEAD_ATTRIBUTION_CUTOFF = '2026-08-20T18:30:00.000Z';

type PayloadType = {
  adminReportDownloadLogId: number;
  customerCode?: string;
  customerMobileNumber?: number;
  airpayId?: number;
  isComplimentaryValuePack?: boolean;
  welcomeOfferPromoCode?: string;
  spenseWebhookName?: string;
  dcbSpenseWebhookName?: string;
  customerSbmSummaryReportType?: CustomerSbmSummaryReportTypeEnum;
  customerDcbSummaryReportType?: CustomerDcbSummaryReportTypeEnum;
  lender?: LenderEnum;
  dateFilterType?: LeadReportDateFilterTypeEnum;
  transactionId?: number;
};

type ProcessReportType = {
  adminReportDownloadLog: AdminReportDownloadLog;
  customerCode?: string;
  customerMobileNumber?: number;
  airpayId?: number;
  isComplimentaryValuePack?: boolean;
  welcomeOfferPromoCode?: string;
  spenseWebhookName?: string;
  dcbSpenseWebhookName?: string;
  customerSbmSummaryReportType?: CustomerSbmSummaryReportTypeEnum;
  customerDcbSummaryReportType?: CustomerDcbSummaryReportTypeEnum;
  lender?: LenderEnum;
  dateFilterType?: LeadReportDateFilterTypeEnum;
  transactionId?: number;
};

export type FetchAdminReportQueryType = {
  fromDate: string;
  toDate: string;
  customerCode?: string;
  customerMobileNumber?: number;
  airpayId?: number;
  status?: CustomerOnboardingDisplayStatusEnum;
  isRewardSuccessReport?: boolean;
  transactionId?: number;
};

type CreditCardsReportQueryDataType = {
  creditCardNetworkId: CreditCardNetworkEnum | null;
  creditCardVariantId: string | null;
  lenderId: LenderEnum;
  'Count of Total Additions': number;
  'Count of Verified Additions': number;
  'Count of unverified Additions': number;
  'Average age of verified users': number;
  'Average age of non-verified users': number;
};

type CustomerValuePackTransactionQueryDataType = {
  customerCode: string;
  customerCreatedAt: string;
  valuePackId: string;
  transactionCreatedAt: string;
  transactionMeta: PaymentTransactionMetaType;
  paymentStatus: PaymentTransactionStatusEnum;
  isRefunded: boolean;
  orderId: string;
  purchaseCount: number;
  response: AirpayTransactionCallbackApiResponseType | Record<string, unknown>;
  utmOrgCode: string;
  rating: number;
  feedback: string;
  userId: string;
  valuePackStatus: PaymentTransactionStatusEnum;
};

type ComplimentaryValuePackQueryDataType = {
  customerCode: string;
  customerCreatedAt: string;
  isComplimentaryValuePack: boolean;
  valuePackName: string;
  thriweName: string;
  valuePackId: string;
  valuePackCreatedAt: string;
  valuePackStatus: PaymentTransactionStatusEnum;
  category: string;
  utmOrgCode: string;
  rating: number;
  feedback: string;
  userId: string;
};

type CustomerValuePackCountType = {
  airpayTransactionCount: number;
  airpayWebhookLogCount: number;
};

type SbmCustomerWelcomeOfferQueryDataType = {
  customerCode?: string;
  customerMobileNumber?: number;
  welcomeOfferPromoCode?: string;
  fromDate: string;
  toDate: string;
};

type SbmCustomerWelcomeOfferDataType = {
  customerCode: string;
  mobile: number;
  sbmStatus: string;
  selectedOffer: WelcomeOfferOptionsEnum;
  offerSelectedDate: DateTime;
};

type SpenseCallbackQueryDataType = {
  spenseWebhookName?: string;
  customerCode?: string;
  fromDate?: string;
  toDate?: string;
};

type DcbSpenseCallbackQueryDataType = {
  dcbSpenseWebhookName?: string;
  customerCode?: string;
  fromDate?: string;
  toDate?: string;
};

type SbmSpenseCallbackDataType = {
  customer_id: string;
  code: string;
  bureau_rating: string;
  full_name: string;
  event_name: string | null;
  event_code: string | null;
  event_type: string;
  event_message: string;
  event_status: string | null;
  response: Record<string, unknown>;
  status: string | null;
  sub_status: string | null;
  create_date: string;
  create_time: string;
  is_last: string;
  credilio_lead_id: string | null;
};

type DcbSpenseCallbackDataType = {
  customer_id: string;
  code: string;
  bureau_rating: string;
  full_name: string;
  event_name: string | null;
  event_code: string | null;
  event_type: string;
  event_message: string;
  event_status: string | null;
  response: Record<string, unknown>;
  status: string | null;
  sub_status: string | null;
  create_date: string;
  create_time: string;
  is_last: string;
  credilio_lead_id: string | null;
};

type CustomerSbmSummaryQueryDataType = {
  customerCode?: string;
  customerMobileNumber?: number;
  customerSbmSummaryReportType?: CustomerSbmSummaryReportTypeEnum;
  fromDate: string;
  toDate: string;
};

type CustomerDcbSummaryQueryDataType = {
  customerCode?: string;
  customerMobileNumber?: number;
  customerDcbSummaryReportType?: CustomerDcbSummaryReportTypeEnum;
  fromDate: string;
  toDate: string;
};

type CustomerSbmTransactionLedgerQueryDataType = {
  customerCode?: string;
  fromDate: string;
  toDate: string;
};

type CustomerDcbTransactionLedgerQueryDataType = {
  customerCode?: string;
  fromDate: string;
  toDate: string;
};

export type CustomerLeadReportQueryDataType = {
  customerCode?: string;
  customerMobileNumber?: number;
  fromDate: string;
  toDate: string;
  lender?: LenderEnum;
  dateFilterType?: LeadReportDateFilterTypeEnum;
};

export type CustomerLeadReportResponseDataType = {
  leadId: number;
  leadDate: string;
  advisorCode: string;
  assignedAdvisor: string;
  organizationCode: string;
  organizationName: string;
  currentRelationshipManagerName: string;
  regionalSalesManagerName: string;
  channelName: string;
  displayStatus: string;
  techStatus: string;
  currentSubStatus: string;
  submitDate: string;
  cardIssuedDate: string;
  applicationType: string;
  utmSource: string;
  utmPartnerName: string;
  utmCampaign: string;
  utmOrgCode: string;
  utmAdvisorCode: string;
  utmAgentId: string;
  utmCard: string;
  utmCustomerId: string;
  utmApplyFor: string;
  utmTerm: string;
  utmMedium: string;
  gclId: string;
  source: string | null;
  customerCode: string;
  fdAmount: string | null;
  afAd: string;
  afCId: string;
  afAdId: string;
  afAdset: string;
  campaign: string;
  afChannel: string;
  afAdsetId: string;
  mediaSource: string;
  campaignType: string;
  advertisingId: string;
  isRetargeting: boolean;
  sortDate: string;
  lender: string;
  lastPaymentDate: string | null;
  vkycUrl: string | null;
};

export type CustomerSummaryQueryResponseDataType = {
  customerId: number;
  fullName: string;
  code: string;
  mobile: number;
  creditLimit: number;
  maritalStatus: string;
  referer: string;
  utmSource: string;
  utmCampaign: string;
  age: number;
  gender: SpenseGenderEnum;
  permanentAddress: string;
  presentAddress: string;
  pincode: number;
  cardIssuedDate: Date;
  virtualCardActivated: boolean;
  physicalCardEligible: boolean;
  dispatchDate: Date;
  awb: string;
  physicalCardActivated: boolean;
  cardClosed: boolean;
  cardClosedDate: Date;
  cardBlocked: boolean;
  statementGeneratedDate: Date;
  billPaid: boolean;
  paymentDueStatus: string;
  paymentDueAmount: number;
  cardUtilization: number;
  dpd: number;
  statusChangeDate: Date;
  billingCycleChanged: boolean;
  transactionsEnabled: boolean;
  numberOfTransactions: number;
  totalTransactionAmount: number;
  atmTransactionAmount: number;
  onlineTransactionAmount: number;
  domesticAtmEnabled: boolean;
  domesticPosEnabled: boolean;
  domesticOnlineEnabled: boolean;
  domesticContactlessEnabled: boolean;
  internationalAtmEnabled: boolean;
  internationalPosEnabled: boolean;
  internationalOnlineEnabled: boolean;
  internationalContactlessEnabled: boolean;
  internationalEnabled: boolean;
  dynamicCurrencyConversion: boolean;
  topUpsDone: boolean;
  totalTopUps: number;
  fdSuccessDate: Date;
  fdRefundDate: Date;
  fdCreatedDate: Date;
  kycInitiatedDate: Date;
  kycCompletedDate: Date;
  vkycAttempt: number;
  refundCount: number;
  threshold: number;
  totalUtilized: number;
  totalUtilization: number;
  availableLimit: number;
};

export type CustomerSbmTransactionLedgerResponseDataType = {
  customerId: number;
  fullName: string;
  code: string;
  type: CustomerSbmTransactionTypeEnum;
  subType: CustomerSbmTransactionSubTypeEnum;
  utilizationReceived: number;
  threshold: number;
  creditLimit: number;
  transactionValue: number;
  totalUtilized: number;
  totalUtilization: number;
  availableLimit: number;
  createdDate: Date;
  isManualEntry: boolean;
};

type CustomerRewardTransactionQueryDataType = {
  customerId: number;
  customerCode: string;
  customerMobileNumber: number;
  amountPaid: number;
  voucherMaster: ModelAttributes<VoucherMaster>;
  coinsRedeemed: number;
  balanceBeforeTxn: number;
  balanceAfterTxn: number;
  paymentStatus: PaymentTransactionStatusEnum;
  rewardAssignmentStatus: RewardsStatusEnum;
  sbmCardIssued: string;
  dcbCardIssued: string;
  yesCardIssued: string;
  orderId: string;
  customerRewardsOrderId: string;
  rewardCreatedAt: Date;
  paymentGateway: PaymentGatewayEnum | null;
};

type CustomerRewardCountType = {
  airpayTransactionCount: number;
};

export type CustomerDcbTransactionLedgerResponseDataType = {
  customerId: number;
  fullName: string;
  code: string;
  type: CustomerSbmTransactionTypeEnum;
  subType: CustomerSbmTransactionSubTypeEnum;
  utilizationReceived: number;
  threshold: number;
  creditLimit: number;
  transactionValue: number;
  totalUtilized: number;
  totalUtilization: number;
  availableLimit: number;
  createdDate: Date;
  isManualEntry: boolean;
};

class AdminReportDownloadQueue extends BaseKafkaQueue<PayloadType> {
  protected async storeError({ adminReportDownloadLogId }: PayloadType, error: Error): Promise<void> {
    await AdminReportDownloadLog.validateUpdate(adminReportDownloadLogId, {
      status: ResponseTypeEnum.FAILED,
      error: true,
      success: false,
      errorDetails: { error: error.message, stack: error.stack },
    });
  }

  public async send(options: CreateReportType): Promise<void> {
    const from = options.fromDate ? DateTime.fromFormat(options.fromDate, 'yyyy-MM-dd').startOf('day') : undefined;
    const to = options.toDate ? DateTime.fromFormat(options.toDate, 'yyyy-MM-dd').endOf('day') : undefined;

    const params = {
      reportType: options.type,
      customerCode: options.customerCode,
      customerMobileNumber: options.customerMobileNumber,
      airpayId: options.airpayId,
      isComplimentaryValuePack: options.isComplimentaryValuePack,
      welcomeOfferPromoCode: options.welcomeOfferPromoCode,
      spenseWebhookName: options.spenseWebhookName,
      dcbSpenseWebhookName: options.dcbSpenseWebhookName,
      customerName: options.customerName,
      customerSbmSummaryReportType: options.customerSbmSummaryReportType,
      customerDcbSummaryReportType: options.customerDcbSummaryReportType,
      lender: options.lender,
      dateFilterType: options.dateFilterType,
      transactionId: options.transactionId,
    };
    const adminReportDownloadLog = await AdminReportDownloadLog.create({
      adminId: options.adminId,
      ...(from && { from }),
      ...(to && { to }),
      type: options.type,
      params,
      status: ResponseTypeEnum.QUEUED,
    });

    try {
      await this.add({
        adminReportDownloadLogId: adminReportDownloadLog.id,
        customerCode: options.customerCode,
        customerMobileNumber: options.customerMobileNumber,
        airpayId: options.airpayId,
        isComplimentaryValuePack: options.isComplimentaryValuePack,
        welcomeOfferPromoCode: options.welcomeOfferPromoCode,
        spenseWebhookName: options.spenseWebhookName,
        dcbSpenseWebhookName: options.dcbSpenseWebhookName,
        customerSbmSummaryReportType: options.customerSbmSummaryReportType,
        customerDcbSummaryReportType: options.customerDcbSummaryReportType,
        lender: options.lender,
        dateFilterType: options.dateFilterType,
        transactionId: options.transactionId,
      });
    } catch (error) {
      await this.storeError({ adminReportDownloadLogId: adminReportDownloadLog.id }, error);
    }
  }

  public async process({
    adminReportDownloadLogId,
    customerCode,
    customerMobileNumber,
    airpayId,
    isComplimentaryValuePack,
    welcomeOfferPromoCode,
    spenseWebhookName,
    dcbSpenseWebhookName,
    customerSbmSummaryReportType,
    customerDcbSummaryReportType,
    lender,
    dateFilterType,
    transactionId,
  }: PayloadType): Promise<boolean> {
    const adminReportDownloadLog = await AdminReportDownloadLog.find(adminReportDownloadLogId);

    if (!adminReportDownloadLog) {
      return false;
    }
    let fileUrl = '';
    try {
      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_ONBOARDING) {
        fileUrl = await this.processOnboardingReport({ adminReportDownloadLog });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CREDIT_SCORE) {
        fileUrl = await this.processCreditScoreReport({ adminReportDownloadLog });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CREDIT_CARDS) {
        fileUrl = await this.processCreditCardsReport({ adminReportDownloadLog });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_LISTING) {
        fileUrl = await this.processCustomerListingReport({ adminReportDownloadLog });
      }
      if (adminReportDownloadLog.type === AdminReportEnum.VALUE_PACKS) {
        fileUrl = await this.processValuePacksReport({ adminReportDownloadLog });
      }
      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_VALUE_PACKS) {
        fileUrl = await this.processCustomerValuePacksReport({
          adminReportDownloadLog,
          customerCode,
          customerMobileNumber,
          airpayId,
          isComplimentaryValuePack,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.SBM_WELCOME_OFFER) {
        fileUrl = await this.processSbmCustomerWelcomeOfferReport({
          adminReportDownloadLog,
          customerCode,
          customerMobileNumber,
          welcomeOfferPromoCode,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.SPENSE_CALLBACK_REPORT) {
        fileUrl = await this.processSpenseCallbackReport({
          adminReportDownloadLog,
          spenseWebhookName,
          customerCode,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.DCB_SPENSE_CALLBACK_REPORT) {
        fileUrl = await this.processDcbSpenseCallbackReport({
          adminReportDownloadLog,
          dcbSpenseWebhookName,
          customerCode,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_SBM_SUMMARY) {
        fileUrl = await this.processCustomerSbmSummaryReport({
          adminReportDownloadLog,
          customerCode,
          customerMobileNumber,
          customerSbmSummaryReportType,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_SBM_TRANSACTION_LEDGER) {
        fileUrl = await this.processCustomerSbmTransactionLedgerReport({
          adminReportDownloadLog,
          customerCode,
        });
      }
      if (adminReportDownloadLog.type === AdminReportEnum.REWARDS) {
        fileUrl = await this.processCustomerRewardReport({
          adminReportDownloadLog,
          customerCode,
          customerMobileNumber,
          transactionId,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_DCB_SUMMARY) {
        fileUrl = await this.processCustomerDcbSummaryReport({
          adminReportDownloadLog,
          customerCode,
          customerMobileNumber,
          customerDcbSummaryReportType,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_DCB_TRANSACTION_LEDGER) {
        fileUrl = await this.processCustomerDcbTransactionLedgerReport({
          adminReportDownloadLog,
          customerCode,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.CUSTOMER_LEAD_REPORT) {
        fileUrl = await this.processCustomerLeadReport({
          adminReportDownloadLog,
          customerCode,
          customerMobileNumber,
          lender,
          dateFilterType,
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.REFER_EARN_REPORT) {
        fileUrl = await this.processReferEarnReport({
          customerCode,
          customerMobileNumber,
          fromDate: adminReportDownloadLog.from.toUTC().toFormat('yyyy-MM-dd HH:mm:ss.SSS'),
          toDate: adminReportDownloadLog.to.toUTC().toFormat('yyyy-MM-dd HH:mm:ss.SSS'),
        });
      }

      if (adminReportDownloadLog.type === AdminReportEnum.ONARRIVAL_REPORT) {
        fileUrl = await this.processOnArrivalReport({
          customerCode,
          fromDate: adminReportDownloadLog.from.toUTC().toSQL() as string,
          toDate: adminReportDownloadLog.to.toUTC().toSQL() as string,
        });
      }

      Object.assign(adminReportDownloadLog, {
        status: ResponseTypeEnum.PROCESSED,
        error: false,
        success: true,
        fileUrl,
      });
      await adminReportDownloadLog.save();
      return true;
    } catch (error) {
      await this.storeError({ adminReportDownloadLogId }, error);
      return false;
    }
  }

  public async processOnboardingReport({ adminReportDownloadLog }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;

    const batchSize = 100;
    const [{ count }] = await this.fetchCustomerOnboardingReportData({ fromDate, toDate }, { countOnly: true });

    const fileName = `onboarding-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    if (count === 0) {
      const row = {
        'Customer ID': null,
        'Journey Start Date': null,
        'Customer Name': null,
        'Onboarding Status': null,
        'Date of PAN Verified': null,
        'Date of OTP Verified': null,
        'Date of Bureau Fetched': null,
        'Bureau Band': null,
        'Account Suspended': null,
        'Account Suspension Date': null,
        'Customer Source': null,
        'Bureau Type': null,
        'Source type': null,
      };
      DocumentService.initiateCSVTransform(row, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);

    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const customerData = await this.fetchCustomerOnboardingReportData({ fromDate, toDate }, { offset, batchSize });

      for (const [index, customer] of customerData.entries()) {
        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(customer, readStream, writeStream);
        }
        readStream.push(customer);
      }
    }

    return DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  private async fetchCustomerOnboardingReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CountType[]>;

  private async fetchCustomerOnboardingReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<FetchCustomerOnboardingReportDataType[]>;

  private async fetchCustomerOnboardingReportData(
    queryData: FetchAdminReportQueryType,
    options?: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<FetchCustomerOnboardingReportDataType[] | CountType[]> {
    const status = queryData.status ? CustomerStatusAndStatusMapping[queryData.status] : null;

    const baseQuery = Customer.query({ connection: 'pg_read' })
      .leftJoin(BureauReport.table, Customer.queryColumn('id'), BureauReport.queryColumn('customerId'))
      .andWhereBetween(Customer.queryColumn('createdAt'), [queryData.fromDate, queryData.toDate])
      .whereNotIn(Customer.queryColumn('status'), [CustomerStatusEnum.IN_PROGRESS])
      .if(status, (ifQuery) => {
        ifQuery.andWhereIn('status', queryData.status as unknown as CustomerStatusEnum[]);
      });

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<FetchCustomerOnboardingReportDataType>()
          .select([
            `${Customer.queryColumn('code')} AS Customer ID`,
            Database.raw(
              `TO_CHAR(((${Customer.queryColumn(
                'registrationStartDate',
              )}) at time zone 'Asia/Kolkata')::timestamptz, 'yyyy-mm-dd') AS "Journey Start Date"`,
            ),
            `${Customer.queryColumn('fullName')} AS Customer Name`,
            //TODO: Please change this whenever changes are made in CustomerStatusEnum
            Database.raw(`
            CASE
              WHEN ${Customer.queryColumn('status')} = '${CustomerStatusEnum.APPROVED}' THEN 'Registration Completed'
              WHEN ${Customer.queryColumn('status')} = '${CustomerStatusEnum.SUSPENDED}' THEN 'Account Suspended'
            END
            AS "Onboarding Status"
          `),
            Database.raw(
              `TO_CHAR((${Customer.queryColumn(
                'panVerifiedDate',
              )} at time zone 'Asia/Kolkata')::timestamptz, 'yyyy-mm-dd') AS "Date of PAN Verified"`,
            ),
            Database.raw(
              `TO_CHAR((${Customer.queryColumn(
                'createdAt',
              )} at time zone 'Asia/Kolkata')::timestamptz, 'yyyy-mm-dd') AS "Date of OTP Verified"`,
            ),
            Database.raw(
              `TO_CHAR((${BureauReport.queryColumn(
                'refreshDate',
              )} at time zone 'Asia/Kolkata')::timestamptz, 'yyyy-mm-dd') AS "Date of Bureau Fetched"`,
            ),
            Database.raw(`${Customer.queryColumn('meta')}->>'bureauRating' AS "Bureau Band"`),
            Database.raw(`
                CASE
                  WHEN ${Customer.queryColumn('status')} = '${CustomerStatusEnum.SUSPENDED}' THEN 'YES'
                  ELSE 'NO'
                END AS "Account Suspended"
              `),
            Database.raw(`${Customer.queryColumn('suspendedDate')} AS "Account Suspension Date"`),
            Database.raw(`${BureauReport.queryColumn('createdFrom')} AS "Customer Source"`),
            Database.raw(`${Customer.queryColumn('meta')}->>'onboardingCustomerBureauType' AS "Bureau Type"`),
            Database.raw(`${Customer.queryColumn('meta')}->>'sourceType' AS "Source type"`),
          ])
          .orderBy(Customer.queryColumn('createdAt'), 'desc');
  }

  private async processCreditScoreReport({ adminReportDownloadLog }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;

    const batchSize = 1000;
    const [{ count }] = await this.fetchCreditScoreReportData({ fromDate, toDate }, { countOnly: true });

    const fileName = `credit-score-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCreditScoreReportDataType = {
      'Customer ID': null,
      'Journey Start Date': null,
      'Customer Name': null,
      'Onboarding Status': null,
      Gender: null,
      Age: null,
      'Credit Band': null,
      'Latest Bureau Date': null,
      NTC: null,
      'Ontime Payments %': null,
      'Credit Utilization %': null,
      'Credit Age': null,
      'Total Accounts': null,
      'Credit Enquiries': null,
      'Total Active Accounts': null,
      'Total Closed Accounts': null,
      'Total Active CC Accounts': null,
      'Total Closed CC Accounts': null,
    };

    if (count === 0) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);

    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const customerData = await this.fetchCreditScoreReportData({ fromDate, toDate }, { offset, batchSize });
      for (const [index, customer] of customerData.entries()) {
        const row = Object.assign({}, data, {
          'Customer ID': customer.code,
          'Journey Start Date': customer.registrationStartDate
            ? customer.registrationStartDate.toFormat('yyyy-MM-dd')
            : null,
          'Customer Name': customer.fullName,
          'Onboarding Status': AdminService.fetchOnboardingStatus(customer.status),
          Gender: _.startCase(customer.gender),
          Age: customer.birthDate ? Math.floor(Math.abs(customer.birthDate.diffNow('years')?.years || 0)) : null,
          'Credit Band': customer.meta?.bureauRating || null,
          'Latest Bureau Date': customer.bureauReport?.refreshDate
            ? customer.bureauReport?.refreshDate.toFormat('yyyy-MM-dd')
            : null,
          NTC:
            !customer.meta?.bureauRating || customer.meta?.bureauRating === BureauRatingEnum.NEW_TO_CREDIT
              ? 'Yes'
              : 'No',
        });

        if (
          customer.bureauReport?.report &&
          customer.bureauReport?.type !== BureauReportTypeEnum.NTC &&
          !Utils.isEmptyObject(customer.bureauReport?.report)
        ) {
          row['Ontime Payments %'] = BureauReportService.getOnTimePaymentPercent(customer.bureauReport?.report).value;
          row['Credit Utilization %'] = BureauReportService.calculateCreditCardUtilizationPercent(
            customer.bureauReport?.report,
          ).value;
          row['Credit Age'] = BureauReportService.getCreditAge(customer.bureauReport?.report).value;
          row['Total Accounts'] = `${BureauReportService.getAccountCount(customer.bureauReport?.report).value}`;
          row['Credit Enquiries'] = `${BureauReportService.getCreditEnquires(customer.bureauReport?.report, 30).value}`;
          row['Total Active Accounts'] = `${
            BureauReportService.filterBureauAccounts({
              accountDetails: customer.bureauReport?.report?.accountDetails,
              accountStatus: AccountStatusEnum.ACTIVE,
            }).length
          }`;
          row['Total Closed Accounts'] = `${
            BureauReportService.filterBureauAccounts({
              accountDetails: customer.bureauReport?.report?.accountDetails,
              accountStatus: AccountStatusEnum.CLOSED,
            }).length
          }`;
          row['Total Active CC Accounts'] = `${
            BureauReportService.filterBureauAccounts({
              accountDetails: customer.bureauReport?.report?.accountDetails,
              accountStatus: AccountStatusEnum.ACTIVE,
              accountType: BureauReportAccountType[BureauReportAccountTypeEnum.CREDIT_CARD],
            }).length
          }`;
          row['Total Closed CC Accounts'] = `${
            BureauReportService.filterBureauAccounts({
              accountDetails: customer.bureauReport?.report?.accountDetails,
              accountStatus: AccountStatusEnum.CLOSED,
              accountType: BureauReportAccountType[BureauReportAccountTypeEnum.CREDIT_CARD],
            }).length
          }`;
        }

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }

    return DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  private async fetchCreditScoreReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CountType[]>;

  private async fetchCreditScoreReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<Customer[]>;

  private async fetchCreditScoreReportData(
    queryData: FetchAdminReportQueryType,
    options?: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<Customer[] | CountType[]> {
    const baseQuery = Customer.query({ connection: 'pg_read' }).whereBetween(Customer.queryColumn('createdAt'), [
      queryData.fromDate,
      queryData.toDate,
    ]);

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options?.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery.preload('bureauReport').orderBy(Customer.queryColumn('createdAt'), 'desc');
  }

  private async processCreditCardsReport({ adminReportDownloadLog }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;

    const batchSize = 100;
    const [{ count }] = await this.fetchCreditCardsReportData({ fromDate, toDate }, { countOnly: true });

    const fileName = `credit-cards-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCreditCardsReportDataType = {
      'Name Of Credit Card': null,
      Lender: null,
      Network: null,
      'Count of Total Additions': null,
      'Count of Verified Additions': null,
      'Count of unverified Additions': null,
      'Average age of verified users': null,
      'Average age of non-verified users': null,
    };

    if (count === 0) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);

    const creditCardNetworks = await CreditCardNetworkService.getAllActiveCardNetworks();
    const lenders = await LenderService.getAllLenders();
    const cardVariants = await CreditCardVariantService.getAllCardVariants();

    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const customerData = await this.fetchCreditCardsReportData({ fromDate, toDate }, { offset, batchSize });
      for (const [index, customer] of customerData.entries()) {
        const row = Object.assign({}, data, {
          Lender: lenders.find((lender) => lender.id === customer.lenderId)?.shortName || null,
          'Count of Total Additions': `${customer['Count of Total Additions']}`,
          'Count of Verified Additions': `${customer['Count of Verified Additions']}`,
          'Count of unverified Additions': `${customer['Count of unverified Additions']}`,
          'Average age of verified users': `${Math.floor(customer['Average age of verified users'])}`,
          'Average age of non-verified users': `${Math.floor(customer['Average age of non-verified users'])}`,
        });

        if (customer.creditCardNetworkId) {
          row.Network =
            creditCardNetworks.find((network) => network.id === customer.creditCardNetworkId)?.name ||
            _.startCase(customer.creditCardNetworkId);
        }

        if (customer.creditCardVariantId) {
          row['Name Of Credit Card'] =
            cardVariants.find((variant) => variant.id === customer.creditCardVariantId)?.name || null;
        }

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }

    return await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  private async fetchCreditCardsReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CountType[]>;

  private async fetchCreditCardsReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<CreditCardsReportQueryDataType[]>;

  private async fetchCreditCardsReportData(
    queryData: FetchAdminReportQueryType,
    options?: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CreditCardsReportQueryDataType[] | CountType[]> {
    const baseQuery = CustomerCreditCard.query({ connection: 'pg_read' })
      .whereBetween(CustomerCreditCard.queryColumn('createdAt'), [queryData.fromDate, queryData.toDate])
      .andWhere(CustomerCreditCard.queryColumn('isDeleted'), '=', false)
      .groupBy([
        CustomerCreditCard.queryColumn('creditCardVariantId'),
        CustomerCreditCard.queryColumn('creditCardNetworkId'),
        CustomerCreditCard.queryColumn('lenderId'),
      ]);

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<CreditCardsReportQueryDataType>()
          .innerJoin(
            `${Customer.table} as tc`,
            Customer.queryColumn('id', 'tc'),
            CustomerCreditCard.queryColumn('customerId'),
          )
          .select([
            `${CustomerCreditCard.queryColumn('creditCardNetworkId')} as creditCardNetworkId`,
            `${CustomerCreditCard.queryColumn('creditCardVariantId')} as creditCardVariantId`,
            `${CustomerCreditCard.queryColumn('lenderId')} as lenderId`,
            Database.raw(`COUNT(${CustomerCreditCard.queryColumn('isVerified')}) AS "Count of Total Additions"`),
            Database.raw(
              `COUNT(${CustomerCreditCard.queryColumn('isVerified')}) FILTER (WHERE ${CustomerCreditCard.queryColumn(
                'isVerified',
              )} = TRUE) AS "Count of Verified Additions"`,
            ),
            Database.raw(
              `COUNT(${CustomerCreditCard.queryColumn('isVerified')}) FILTER (WHERE ${CustomerCreditCard.queryColumn(
                'isVerified',
              )} = FALSE) AS "Count of unverified Additions"`,
            ),
            Database.raw(
              `COALESCE(AVG(DATE_PART('year', AGE(CURRENT_DATE, ${Customer.queryColumn(
                'birthDate',
                'tc',
              )}))) FILTER (where is_verified = true), 0) as "Average age of verified users"`,
            ),
            Database.raw(
              `COALESCE (AVG(DATE_PART('year', AGE(CURRENT_DATE, ${Customer.queryColumn(
                'birthDate',
                'tc',
              )}))) FILTER (where is_verified = false), 0) as "Average age of non-verified users"`,
            ),
          ]);
  }

  private async processCustomerListingReport({ adminReportDownloadLog }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;

    const batchSize = 1000;
    const [{ count }] = await this.fetchCustomerListingReportData({ fromDate, toDate }, { countOnly: true });

    const fileName = `customer-listing-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCustomerListingReportDataType = {
      'Customer ID': null,
      'Journey Start Date': null,
      'Onboarding Status': null,
      Age: null,
      Gender: null,
      'Credit Band': null,
      'Latest Bureau Date': null,
      'Total Verified Cards': null,
      'Total Unverified Cards': null,
      'Total Value Packs Purchased': null,
    };

    if (count === 0) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);

    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const customerData = await this.fetchCustomerListingReportData({ fromDate, toDate }, { offset, batchSize });
      for (const [index, customer] of customerData.entries()) {
        let verifiedCardCount = 0;
        let unverifiedCardCount = 0;
        let purchasedValuePackCount = 0;

        if (customer.customerCreditCards?.length) {
          for (const customerCreditCard of customer.customerCreditCards) {
            customerCreditCard.isVerified ? verifiedCardCount++ : unverifiedCardCount++;
          }
        }

        if (customer.customerValuePacks?.length) {
          purchasedValuePackCount = customer.customerValuePacks.length;
        }

        const row = Object.assign({}, data, {
          'Customer ID': customer.code,
          'Journey Start Date': customer.registrationStartDate
            ? customer.registrationStartDate.toFormat('yyyy-MM-dd')
            : null,
          'Onboarding Status': AdminService.fetchOnboardingStatus(customer.status),
          Age: customer.birthDate ? Math.floor(Math.abs(customer.birthDate.diffNow('years')?.years || 0)) : null,
          Gender: _.startCase(customer.gender),
          'Credit Band': customer.meta?.bureauRating || null,
          'Latest Bureau Date': customer.bureauReport?.refreshDate
            ? customer.bureauReport?.refreshDate.toFormat('yyyy-MM-dd')
            : null,
          'Total Verified Cards': verifiedCardCount,
          'Total Unverified Cards': unverifiedCardCount,
          'Total Value Packs Purchased': purchasedValuePackCount,
        });

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }

    return await DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  private async fetchCustomerListingReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CountType[]>;

  private async fetchCustomerListingReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<Customer[]>;

  private async fetchCustomerListingReportData(
    queryData: FetchAdminReportQueryType,
    options?: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<Customer[] | CountType[]> {
    const status = queryData.status ? CustomerStatusAndStatusMapping[queryData.status] : null;

    const baseQuery = Customer.query({ connection: 'pg_read' })
      .whereBetween(Customer.queryColumn('createdAt'), [queryData.fromDate, queryData.toDate])
      .if(status, (ifQuery) => {
        ifQuery.andWhereIn('status', queryData.status as unknown as CustomerStatusEnum[]);
      });

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options?.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .orderBy(Customer.queryColumn('createdAt'), 'desc')
          .preload('bureauReport')
          .preload('customerCreditCards', (customerCreditCardQuery) => {
            customerCreditCardQuery.where(CustomerCreditCard.queryColumn('isDeleted'), false);
          })
          .preload('customerValuePacks', (valuePackQuery) => {
            valuePackQuery
              .where(CustomerValuePack.queryColumn('transactionStatus'), '=', PaymentTransactionStatusEnum.SUCCESS)
              .andWhereBetween(CustomerValuePack.queryColumn('createdAt'), [queryData.fromDate, queryData.toDate]);
          });
  }

  private async processValuePacksReport({ adminReportDownloadLog }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;

    const batchSize = 1000;
    const [{ count }] = await this.fetchValuePackReportData({ fromDate, toDate }, { countOnly: true });
    const fileName = `value-pack-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchValuePackReportDataType = {
      'Brand Pack ID': null,
      'Pack Name': null,
      'Count of Brands': null,
      Brand: null,
      Category: null,
      'Brand Pack Price': null,
      'Count of Active Purchases': null,
      'Count of Inactive Purchases': null,
      'Count of Total Purchases': null,
      'Average Age of Buyers': null,
      'Average Bureau Score of Buyers': null,
      'Count of Complimentary Pack': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);

    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const customerValuePackData = await this.fetchValuePackReportData({ fromDate, toDate }, { offset, batchSize });

      const groupedByValuePackId = customerValuePackData.reduce(
        (
          accumulator: {
            [key: string]: CustomerValuePack[];
          },
          currentValue: CustomerValuePack,
        ) => {
          const valuePackId = currentValue.valuePackId;
          if (!accumulator[valuePackId]) {
            accumulator[valuePackId] = [];
          }
          accumulator[valuePackId].push(currentValue.toObject() as CustomerValuePack);
          return accumulator;
        },
        {},
      );

      for (const [index, [id, customerValuePacks]] of Object.entries(groupedByValuePackId).entries()) {
        const customerAges = _.filter(
          _.map(customerValuePacks, (customerValuePack) => {
            const birthDate = customerValuePack?.customer?.birthDate;
            if (!birthDate) {
              return 0;
            }
            const now = DateTime.now();
            return now.diff(birthDate, 'years').years;
          }),
        );
        const averageAge = customerAges.length ? Math.round(_.mean(customerAges)) : 'NA';

        const customerBureauScores = _.filter(
          _.map(customerValuePacks, (customerValuePack) => customerValuePack?.customer?.meta?.bureauScore),
        );

        const averageScore = customerBureauScores.length ? Math.round(_.mean(customerBureauScores)) : 'NA';

        const brandPackId = id;
        const packName = customerValuePacks[0].valuePack.name;
        const countOfBrands = customerValuePacks[0].valuePack.valuePackOffers.length;
        const offerBrands = customerValuePacks[0].valuePack.valuePackOffers
          .map((valuePackOffer) => valuePackOffer.brand)
          .join(', ');
        const category = customerValuePacks[0].valuePack.category;
        const brandPackPrice = customerValuePacks[0].valuePack.buyForAmount;

        const { countOfActivePurchases, countOfInActivePurchases, countOfComplimentaryPack } =
          customerValuePacks.reduce(
            (purchaseCounts, valuePackItem) => {
              const { expiryDate, meta } = valuePackItem;
              if (new Date(expiryDate.toString()) > new Date()) {
                purchaseCounts.countOfActivePurchases++;
              } else {
                purchaseCounts.countOfInActivePurchases++;
              }
              if (meta.isComplementary) {
                purchaseCounts.countOfComplimentaryPack++;
              }
              return purchaseCounts;
            },
            { countOfActivePurchases: 0, countOfInActivePurchases: 0, countOfComplimentaryPack: 0 },
          );

        const countOfTotalPurchases = customerValuePacks.length;

        const row = {
          'Brand Pack ID': brandPackId,
          'Pack Name': packName,
          'Count of Brands': countOfBrands,
          Brand: offerBrands,
          Category: category,
          'Brand Pack Price': brandPackPrice,
          'Count of Active Purchases': countOfActivePurchases,
          'Count of Inactive Purchases': countOfInActivePurchases,
          'Count of Total Purchases': countOfTotalPurchases,
          'Average Age of Buyers': averageAge,
          'Average Bureau Score of Buyers': averageScore,
          'Count of Complimentary Pack': countOfComplimentaryPack,
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  private async fetchValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CountType[]>;

  private async fetchValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<CustomerValuePack[]>;

  private async fetchValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CustomerValuePack[] | CountType[]> {
    const baseQuery = CustomerValuePack.query({ connection: 'pg_read' })
      .whereBetween(CustomerValuePack.queryColumn('createdAt'), [queryData.fromDate, queryData.toDate])
      .andWhere(CustomerValuePack.columnName('transactionStatus'), '=', PaymentTransactionStatusEnum.SUCCESS);
    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options?.countOnly ? baseQuery.pojo<CountType>().count('*') : baseQuery.preload('customer');
  }

  private async processCustomerValuePacksReport({
    adminReportDownloadLog,
    customerCode,
    customerMobileNumber,
    airpayId,
    isComplimentaryValuePack,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;

    const batchSize = 1000;
    let count;

    if (isComplimentaryValuePack) {
      const [{ count: complimentaryValuePackCount }] = await this.fetchComplimentaryValuePackReportData(
        {
          fromDate,
          toDate,
          customerCode,
          customerMobileNumber,
          airpayId,
        },
        {
          countOnly: true,
        },
      );

      count = complimentaryValuePackCount;
    } else {
      const [{ airpayTransactionCount, airpayWebhookLogCount }] = await this.fetchCustomerValuePackReportData(
        {
          fromDate,
          toDate,
          customerCode,
          customerMobileNumber,
          airpayId,
        },
        {
          countOnly: true,
        },
      );

      count = airpayTransactionCount > airpayWebhookLogCount ? airpayTransactionCount : airpayWebhookLogCount;
    }

    const fileName = `customer-value-pack-report-${DateTime.local().toFormat(
      'yyyy-MM-dd-HH-mm-ss',
    )}-${Utils.uniqueString(5)}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCustomerValuePackReportDataType = {
      'Customer ID': null,
      'Thriwe user ID': null,
      'Onboarding Date': null,
      Date: null,
      'Time of Purchase': null,
      'Airpay ID': null,
      'Thriwe Object ID': null,
      'Pack Name': null,
      Amount: null,
      Category: null,
      'Org ID': null,
      'VP Payment Status': null,
      'Payment Status': null,
      'Thriwe Assignment Status': null,
      'Merchant Transaction ID': null,
      'Called Refund API': null,
      'Is Refund Success': null,
      'Webhoook Payment Status': null,
      'Transaction Status': null,
      'Transaction Payment Status': null,
      Message: null,
      'Repeat Purchase': null,
      Rating: null,
      Feedback: null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);

    if (isComplimentaryValuePack) {
      for (let i = 0; i < loopSize; i++) {
        const offset = i * batchSize;
        const complimentaryValuePackReportData = await this.fetchComplimentaryValuePackReportData(
          { fromDate, toDate, customerCode, customerMobileNumber, airpayId },
          { offset, batchSize },
        );

        for (const [index, complimentaryValuePack] of complimentaryValuePackReportData.entries()) {
          const purchaseDateTime = DateTime.fromJSDate(complimentaryValuePack.valuePackCreatedAt as unknown as Date);
          const date = purchaseDateTime.toFormat('dd/MM/yyyy');
          const time = purchaseDateTime.toFormat('HH:mm:ss');

          const customerOnboardingDate =
            DateTime.fromJSDate(complimentaryValuePack.customerCreatedAt as unknown as Date).toFormat('dd/MM/yyyy') ??
            '';

          const row = {
            'Customer ID': complimentaryValuePack.customerCode,
            'Thriwe user ID': complimentaryValuePack.userId,
            'Onboarding Date': customerOnboardingDate,
            Date: date,
            'Time of Purchase': time,
            'Airpay ID': 'NA',
            'Thriwe Object ID': complimentaryValuePack.valuePackId ?? '',
            'Pack Name': complimentaryValuePack.thriweName ?? complimentaryValuePack.valuePackName ?? '',
            Amount: 0,
            Category: complimentaryValuePack.category ?? '',
            'Org ID': complimentaryValuePack.utmOrgCode ?? '',
            'VP Payment Status': complimentaryValuePack.valuePackStatus ?? '',
            'Payment Status': complimentaryValuePack.valuePackStatus ?? '',
            'Thriwe Assignment Status': complimentaryValuePack.valuePackStatus ?? '',
            'Merchant Transaction ID': 'NA',
            'Called Refund API': false,
            'Is Refund Success': null,
            'Webhoook Payment Status': 'NA',
            'Transaction Status': 'NA',
            'Transaction Payment Status': 'NA',
            Message: 'NA',
            'Repeat Purchase': 'NA',
            Rating: complimentaryValuePack.rating ?? null,
            Feedback: complimentaryValuePack.feedback ?? '',
          } as FetchCustomerValuePackReportDataType;
          if (index === 0 && i === 0) {
            DocumentService.initiateCSVTransform(row, readStream, writeStream);
          }
          readStream.push(row);
        }
      }
    } else {
      for (let i = 0; i < loopSize; i++) {
        const offset = i * batchSize;
        const customerValuePackTransactionData = await this.fetchCustomerValuePackReportData(
          { fromDate, toDate, customerCode, customerMobileNumber, airpayId },
          { offset, batchSize },
        );

        const transactionIdAndStatusMapping: { [key: string]: string } = {};
        for (const [index, customerValuePackTransaction] of customerValuePackTransactionData.entries()) {
          if (
            transactionIdAndStatusMapping[customerValuePackTransaction.orderId] ===
            `${customerValuePackTransaction.response?.TRANSACTIONSTATUS}::${customerValuePackTransaction.response?.TRANSACTIONPAYMENTSTATUS}`
          ) {
            continue;
          }
          transactionIdAndStatusMapping[
            customerValuePackTransaction.orderId
          ] = `${customerValuePackTransaction.response?.TRANSACTIONSTATUS}::${customerValuePackTransaction.response?.TRANSACTIONPAYMENTSTATUS}`;

          const purchaseDateTime = DateTime.fromJSDate(
            customerValuePackTransaction.transactionCreatedAt as unknown as Date,
          );

          const transactionCallbackResponse =
            customerValuePackTransaction?.transactionMeta?.transactionCallbackResponse;

          const customerCode = customerValuePackTransaction.customerCode;
          const date = purchaseDateTime.toFormat('dd/MM/yyyy');
          const time = purchaseDateTime.toFormat('HH:mm:ss');
          const airpayId = transactionCallbackResponse?.APTRANSACTIONID ?? '';
          const packName =
            customerValuePackTransaction?.transactionMeta?.valuePack?.thriweName ??
            customerValuePackTransaction?.transactionMeta?.valuePack?.name ??
            '';
          const orderId = customerValuePackTransaction.orderId;
          const transactionStatus = customerValuePackTransaction.response?.TRANSACTIONSTATUS ?? '';
          const transactionPaymentStatus = customerValuePackTransaction.response?.TRANSACTIONPAYMENTSTATUS ?? '';
          const message = customerValuePackTransaction.response?.MESSAGE ?? '';
          const purchaseCount = customerValuePackTransaction.purchaseCount ?? 0;
          const existingTransactionStatus = customerValuePackTransaction?.response
            ?.TRANSACTIONSTATUS as AirpayTransactionStatusEnum;
          const existingTransactionPaymentStatus = customerValuePackTransaction.response
            ?.TRANSACTIONPAYMENTSTATUS as AirpayTransactionPaymentStatusEnum;
          const paymentStatus = AirpayService.getValuePackDisplayTransactionStatus(
            existingTransactionStatus,
            existingTransactionPaymentStatus,
          );

          const customerOnboardingDate =
            DateTime.fromJSDate(customerValuePackTransaction.customerCreatedAt as unknown as Date).toFormat(
              'dd/MM/yyyy',
            ) ?? '';

          const row = {
            'Customer ID': customerCode,
            'Thriwe user ID': customerValuePackTransaction.userId,
            'Onboarding Date': customerOnboardingDate,
            Date: date,
            'Time of Purchase': time,
            'Airpay ID': airpayId,
            'Thriwe Object ID': customerValuePackTransaction.valuePackId ?? '',
            'Pack Name': packName,
            Amount: customerValuePackTransaction?.transactionMeta?.valuePack?.buyForAmount ?? '',
            Category: customerValuePackTransaction?.transactionMeta?.valuePack?.category ?? '',
            'Org ID': customerValuePackTransaction?.utmOrgCode ?? '',
            'VP Payment Status': customerValuePackTransaction.paymentStatus ?? '',
            'Payment Status': customerValuePackTransaction.paymentStatus ?? '',
            'Thriwe Assignment Status': customerValuePackTransaction?.valuePackStatus ?? '',
            'Merchant Transaction ID': orderId,
            'Called Refund API': customerValuePackTransaction.isRefunded,
            'Is Refund Success': customerValuePackTransaction.transactionMeta?.isRefundSuccess,
            'Webhoook Payment Status': paymentStatus,
            'Transaction Status': transactionStatus,
            'Transaction Payment Status': transactionPaymentStatus,
            Message: message,
            'Repeat Purchase': purchaseCount > 1 ? 'Yes' : 'No',
            Rating: customerValuePackTransaction.rating ?? null,
            Feedback: customerValuePackTransaction.feedback ?? '',
          } as FetchCustomerValuePackReportDataType;
          if (index === 0 && i === 0) {
            DocumentService.initiateCSVTransform(row, readStream, writeStream);
          }
          readStream.push(row);
        }
      }
    }

    return DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  private async processSbmCustomerWelcomeOfferReport({
    adminReportDownloadLog,
    customerCode,
    customerMobileNumber,
    welcomeOfferPromoCode,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;
    const batchSize = 1000;

    const [{ count }] = await this.fetchCustomerWelcomeOfferReportData(
      { fromDate, toDate, customerCode, customerMobileNumber, welcomeOfferPromoCode },
      { countOnly: true },
    );

    const fileName = `sbm-welcome-offer-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchSbmCustomerWelcomeOfferReportType = {
      'novio ID': null,
      'Mobile Number': null,
      'SBM novio Status': null,
      'Welcome Offer Selected': null,
      'Date(Date Of Selection)': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const customerWelcomeOffers = await this.fetchCustomerWelcomeOfferReportData(
        { fromDate, toDate, customerCode, customerMobileNumber, welcomeOfferPromoCode },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, data] of customerWelcomeOffers.entries()) {
        const offerSelectedDate = DateTime.fromJSDate(data?.offerSelectedDate as unknown as Date).toFormat(
          'dd-MM-yyyy HH:mm:ss',
        );

        const row: FetchSbmCustomerWelcomeOfferReportType = {
          'novio ID': data.customerCode,
          'Mobile Number': data.mobile,
          'SBM novio Status': CredilioGidStatusDisplayMapping[data.sbmStatus as CredilioGildStatusEnum],
          'Welcome Offer Selected': data.selectedOffer,
          'Date(Date Of Selection)': offerSelectedDate,
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }

        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async processSpenseCallbackReport({
    adminReportDownloadLog,
    spenseWebhookName,
    customerCode,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from?.toUTC().toFormat('yyyy-MM-dd HH:mm:ss.SSS') ?? undefined;
    const toDate = adminReportDownloadLog.to?.toUTC().toFormat('yyyy-MM-dd HH:mm:ss.SSS') ?? undefined;
    const batchSize = 10000;

    const [{ count }] = await this.fetchSpenseCallbackReportData(
      { fromDate, toDate, spenseWebhookName, customerCode },
      { countOnly: true },
    );

    const fileName = `spense-callback-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchSpenseCallbackReportType = {
      'Customer ID': null,
      Code: null,
      'Bureau Band': null,
      'Full Name': null,
      'Event Name': null,
      'Event Code': null,
      'Event Type': null,
      'Event Message': null,
      'Event Status': null,
      Response: null,
      Status: null,
      'Sub Status': null,
      'Created Date': null,
      'Created Time': null,
      'Is Last': null,
      'Credilio Lead ID': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const spenseCallbackData = await this.fetchSpenseCallbackReportData(
        { fromDate, toDate, spenseWebhookName, customerCode },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, data] of spenseCallbackData.entries()) {
        const filteredResponse = data?.response ? this.filterData(data.response) : {};

        const row: FetchSpenseCallbackReportType = {
          'Customer ID': data.customer_id,
          Code: data.code,
          'Bureau Band': data.bureau_rating,
          'Full Name': data.full_name,
          'Event Name': data.event_name,
          'Event Code': data.event_code,
          'Event Type': data.event_type,
          'Event Message': data.event_message,
          'Event Status': data.event_status,
          Response: JSON.stringify(filteredResponse),
          Status: data.status,
          'Sub Status': data.sub_status,
          'Created Date': data.create_date,
          'Created Time': data.create_time,
          'Is Last': data.is_last,
          'Credilio Lead ID': data.credilio_lead_id,
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }

        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async processDcbSpenseCallbackReport({
    adminReportDownloadLog,
    dcbSpenseWebhookName,
    customerCode,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from?.toUTC().toSQL() ?? undefined;
    const toDate = adminReportDownloadLog.to?.toUTC().toSQL() ?? undefined;
    const batchSize = 1000;

    const [{ count }] = await this.fetchDcbSpenseCallbackReportData(
      { fromDate, toDate, dcbSpenseWebhookName, customerCode },
      { countOnly: true },
    );

    const fileName = `dcb-spense-callback-report-${DateTime.local().toFormat(
      'yyyy-MM-dd-HH-mm-ss',
    )}-${Utils.uniqueString(5)}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchDcbSpenseCallbackReportType = {
      'Customer ID': null,
      Code: null,
      'Bureau Band': null,
      'Full Name': null,
      'Event Name': null,
      'Event Code': null,
      'Event Type': null,
      'Event Message': null,
      'Event Status': null,
      Response: null,
      Status: null,
      'Sub Status': null,
      'Created Date': null,
      'Created Time': null,
      'Is Last': null,
      'Credilio Lead ID': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const dcbSpenseCallbackData = await this.fetchDcbSpenseCallbackReportData(
        { fromDate, toDate, dcbSpenseWebhookName, customerCode },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, data] of dcbSpenseCallbackData.entries()) {
        const filteredResponse = data?.response ? this.filterData(data.response) : {};

        const row: FetchDcbSpenseCallbackReportType = {
          'Customer ID': data.customer_id,
          Code: data.code,
          'Bureau Band': data.bureau_rating,
          'Full Name': data.full_name,
          'Event Name': data.event_name,
          'Event Code': data.event_code,
          'Event Type': data.event_type,
          'Event Message': data.event_message,
          'Event Status': data.event_status,
          Response: JSON.stringify(filteredResponse),
          Status: data.status,
          'Sub Status': data.sub_status,
          'Created Date': data.create_date,
          'Created Time': data.create_time,
          'Is Last': data.is_last,
          'Credilio Lead ID': data.credilio_lead_id,
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }

        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async processCustomerSbmSummaryReport({
    adminReportDownloadLog,
    customerCode,
    customerMobileNumber,
    customerSbmSummaryReportType,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;
    const batchSize = 1000;

    const [{ count }] = await this.fetchCustomerSbmSummaryReportData(
      { fromDate, toDate, customerCode, customerMobileNumber, customerSbmSummaryReportType },
      { countOnly: true },
    );

    const fileName = `customer-sbm-summary-report-${DateTime.local().toFormat(
      'yyyy-MM-dd-HH-mm-ss',
    )}-${Utils.uniqueString(5)}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCustomerSbmSummaryReportType = {
      'Customer ID': null,
      'Customer Code': null,
      'Customer Mobile Number': null,
      'Customer Name': null,
      'Credit Limit': null,
      'Marital Status': null,
      Referer: null,
      'Utm Source': null,
      'Utm Campaign': null,
      Age: null,
      Gender: null,
      'Present Address': null,
      'Permanent Address': null,
      pincode: null,
      'Card Issued Date': null,
      'Virtual Card Activated': null,
      'Physical Card Eligible': null,
      'Dispatch Date': null,
      Awb: null,
      'Physical Card Activated': null,
      'Card Closed': null,
      'Card Blocked': null,
      'Statement Generation Date': null,
      'Bill Paid': null,
      'Payment Due Status': null,
      'Card Utilization': null,
      DPD: null,
      'Status Change Date': null,
      'Pos / Ecom Transaction Amount': null,
      'Domestic Atm Enabled': null,
      'Domestic Pos Enabled': null,
      'Domestic Online Enabled': null,
      'Domestic Contactless Enabled': null,
      'International Atm Enabled': null,
      'International Pos Enabled': null,
      'International online Enabled': null,
      'International Contactless Enabled': null,
      'International Enabled': null,
      'Dynamic Currency Conversion': null,
      'Top Ups Done': null,
      'Total Top ups': null,
      'Total Reward Coins Earned': null,
      'Promotional Reward Coins': null,
      'Sbm Reward Coins': null,
      'Total Used Reward Coins': null,
      'Fd Success Date': null,
      'Fd Refund Date': null,
      'Fd Created Date': null,
      'Kyc Initiated Date': null,
      'Kyc Completed Date': null,
      'Vkyc Attempt': null,
      'Refund Count': null,
      Threshold: null,
      'Total Utilized': null,
      'Total Utilization': null,
      'Available Limit': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const customerSbmSummeries = await this.fetchCustomerSbmSummaryReportData(
        { fromDate, toDate, customerCode, customerMobileNumber, customerSbmSummaryReportType },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, data] of customerSbmSummeries.entries()) {
        const [customerBalance, spentCoins] = await Promise.all([
          RewardsService.getCustomerRewardsBalance(data.customerId),
          CustomerWalletService.getCustomerCoinsSpent(data.customerId),
        ]);

        const row: FetchCustomerSbmSummaryReportType = {
          'Customer ID': `#${data.customerId}`,
          'Credit Limit': data.creditLimit,
          'Marital Status': data.maritalStatus ?? null,
          Referer: data.referer ?? null,
          'Utm Source': data.utmSource ?? null,
          'Utm Campaign': data.utmCampaign ?? null,
          Age: data.age ?? null,
          Gender: data.gender ?? null,
          'Present Address': data.presentAddress ?? null,
          'Permanent Address': data.permanentAddress ?? null,
          pincode: data.pincode ?? null,
          'Card Issued Date': data?.cardIssuedDate
            ? DateTime.fromJSDate(data.cardIssuedDate).toFormat('yyyy-MM-dd')
            : null,
          'Customer Code': data?.code ?? null,
          'Customer Mobile Number': data?.mobile ? Utils.maskMobile(data.mobile) : null,
          'Customer Name': data?.fullName ?? null,
          'Virtual Card Activated': data.virtualCardActivated ? 'Y' : 'N',
          'Physical Card Eligible': data.physicalCardEligible ? 'Y' : 'N',
          'Dispatch Date': data?.dispatchDate ? DateTime.fromJSDate(data.dispatchDate).toFormat('yyyy-MM-dd') : null,
          Awb: data.awb ?? null,
          'Physical Card Activated': data.physicalCardActivated ? 'Y' : 'N',
          'Card Closed': data.cardClosed ? 'Y' : null,
          'Card Blocked': data.cardBlocked ? 'Y' : 'N',
          'Statement Generation Date': data?.statementGeneratedDate
            ? DateTime.fromJSDate(data.statementGeneratedDate).toFormat('yyyy-MM-dd')
            : null,
          'Bill Paid': data.billPaid ? 'Y' : 'N',
          'Payment Due Status': data.paymentDueStatus ?? null,
          'Card Utilization': data.cardUtilization ? `${data.cardUtilization}%` : null,
          DPD: data.dpd ?? null,
          'Status Change Date': data?.statusChangeDate
            ? DateTime.fromJSDate(data.statusChangeDate).toFormat('yyyy-MM-dd')
            : null,
          'Pos / Ecom Transaction Amount': data.onlineTransactionAmount ?? null,
          'Domestic Atm Enabled': data.domesticAtmEnabled ? 'Y' : 'N',
          'Domestic Pos Enabled': data.domesticPosEnabled ? 'Y' : 'N',
          'Domestic Online Enabled': data.domesticOnlineEnabled ? 'Y' : 'N',
          'Domestic Contactless Enabled': data.domesticContactlessEnabled ? 'Y' : 'N',
          'International Atm Enabled': data.internationalAtmEnabled ? 'Y' : 'N',
          'International Pos Enabled': data.internationalPosEnabled ? 'Y' : 'N',
          'International online Enabled': data.internationalOnlineEnabled ? 'Y' : 'N',
          'International Contactless Enabled': data.internationalContactlessEnabled ? 'Y' : 'N',
          'International Enabled': data.internationalEnabled ? 'Y' : 'N',
          'Dynamic Currency Conversion': data.dynamicCurrencyConversion ? 'Y' : 'N',
          'Top Ups Done': data.topUpsDone ? 'Y' : 'N',
          'Total Top ups': data.totalTopUps ?? null,
          'Total Reward Coins Earned': (customerBalance?.coins ?? 0) + (customerBalance?.promoCoins ?? 0),
          'Promotional Reward Coins': customerBalance?.promoCoins ?? 0,
          'Sbm Reward Coins': customerBalance?.coins ?? 0,
          'Total Used Reward Coins': (spentCoins?.coins ?? 0) + (spentCoins?.promotionalCoins ?? 0),
          'Fd Success Date': data?.fdSuccessDate
            ? DateTime.fromJSDate(data.fdSuccessDate).toFormat('yyyy-MM-dd')
            : null,
          'Fd Refund Date': data?.fdRefundDate ? DateTime.fromJSDate(data.fdRefundDate).toFormat('yyyy-MM-dd') : null,
          'Fd Created Date': data?.fdCreatedDate
            ? DateTime.fromJSDate(data.fdCreatedDate).toFormat('yyyy-MM-dd')
            : null,
          'Kyc Initiated Date': data?.kycInitiatedDate
            ? DateTime.fromJSDate(data.kycInitiatedDate).toFormat('yyyy-MM-dd')
            : null,
          'Kyc Completed Date': data?.kycCompletedDate
            ? DateTime.fromJSDate(data.kycCompletedDate).toFormat('yyyy-MM-dd')
            : null,
          'Vkyc Attempt': data.vkycAttempt ?? null,
          'Refund Count': data.refundCount ?? null,
          Threshold: data.threshold ?? null,
          'Total Utilized': data.totalUtilized ?? null,
          'Total Utilization': data.totalUtilization ?? null,
          'Available Limit': data.availableLimit ?? null,
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async processCustomerSbmTransactionLedgerReport({
    adminReportDownloadLog,
    customerCode,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;
    const batchSize = 1000;

    const [{ count }] = await this.fetchCustomerSbmTransactionLedgerReportData(
      { fromDate, toDate, customerCode },
      { countOnly: true },
    );

    const fileName = `customer-sbm-transaction-ledger-report-${DateTime.local().toFormat(
      'yyyy-MM-dd-HH-mm-ss',
    )}-${Utils.uniqueString(5)}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCustomerSbmTransactionLedgerType = {
      'Customer ID': null,
      'Customer Code': null,
      'Customer Name': null,
      Type: null,
      'Sub Type': null,
      'Utilization Received': null,
      Threshold: null,
      'Credit limit': null,
      'Transaction Value': null,
      'Total utilized': null,
      'Total utilization Percentage': null,
      'Available Limit': null,
      'Created Date': null,
      'Is Manual Entry': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const customerSbmTransactionsLedger = await this.fetchCustomerSbmTransactionLedgerReportData(
        { fromDate, toDate, customerCode },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, data] of customerSbmTransactionsLedger.entries()) {
        const row: FetchCustomerSbmTransactionLedgerType = {
          'Customer ID': `#${data.customerId}`,
          'Customer Code': data.code,
          'Customer Name': data.fullName,
          Type: data.type,
          'Sub Type': data.subType,
          'Utilization Received': data.utilizationReceived,
          Threshold: data.threshold,
          'Credit limit': data.creditLimit,
          'Transaction Value': data.transactionValue,
          'Total utilized': data.totalUtilized,
          'Total utilization Percentage': data.totalUtilization,
          'Available Limit': data.availableLimit,
          'Created Date': `="${DateTime.fromJSDate(data.createdDate).toFormat('dd/MM/yyyy')}"`,
          'Is Manual Entry': data?.isManualEntry ? 'YES' : '',
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async fetchComplimentaryValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CountType[]>;

  private async fetchComplimentaryValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<ComplimentaryValuePackQueryDataType[]>;

  private async fetchComplimentaryValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<ComplimentaryValuePackQueryDataType[] | CountType[]> {
    const { customerCode, customerMobileNumber, airpayId, fromDate, toDate } = queryData;

    const baseQuery = CustomerValuePack.query({ connection: 'pg_read' })
      .whereBetween(CustomerValuePack.queryColumn('createdAt'), [fromDate, toDate])
      .andWhereRaw(`${CustomerValuePack.queryColumn('meta')}->>'isComplementary' = 'true'`)
      .innerJoin(Customer.table, Customer.queryColumn('id'), CustomerValuePack.queryColumn('customerId'))
      .joinRaw(
        `LEFT JOIN ${CustomerReview.table} on ${CustomerReview.queryColumn('customerId')} = ${Customer.queryColumn(
          'id',
        )} and ${CustomerReview.queryColumn('entityId')} = ${CustomerValuePack.queryColumn('valuePackId')}
        and ${CustomerValuePack.queryColumn('transactionStatus')} = '${PaymentTransactionStatusEnum.SUCCESS}'`,
      )
      .joinRaw(
        `INNER JOIN ${CustomerThriweUserMapping.table} ON ${CustomerThriweUserMapping.queryColumn(
          'customerId',
        )} = ${Customer.queryColumn('id')}`,
      )
      .if(customerCode, (ifQuery) => {
        ifQuery.andWhere(Customer.queryColumn('code'), customerCode as string);
      })
      .if(customerMobileNumber, (ifQuery) => {
        ifQuery
          .innerJoin(Mobile.table, Mobile.queryColumn('customerId'), Customer.queryColumn('id'))
          .andWhere(Mobile.queryColumn('mobile'), customerMobileNumber as number);
      })
      .if(airpayId, (ifQuery) => {
        ifQuery.preload('paymentTransaction').andWhere(PaymentTransaction.queryColumn('id'), airpayId as number);
      });

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery?.offset(options.offset).limit(options.batchSize);
    }

    return options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<ComplimentaryValuePackQueryDataType>()
          .select([
            `${CustomerValuePack.queryColumn('valuePackId')} as valuePackId`,
            `${Customer.queryColumn('code')} as customerCode`,
            `${Customer.queryColumn('createdAt')} as customerCreatedAt`,
            `${CustomerValuePack.queryColumn('createdAt')} as valuePackCreatedAt`,
            Database.rawQuery(`${CustomerValuePack.queryColumn('valuePack')}->>'category' as "category"`),
            `${Customer.queryColumn('utmOrgCode')} as utmOrgCode`,
            Database.rawQuery(`${CustomerValuePack.queryColumn('valuePack')}->>'name' as "valuePackName"`),
            Database.rawQuery(`${CustomerValuePack.queryColumn('valuePack')}->>'thriweName' as "thriweName"`),
            `${CustomerValuePack.queryColumn('transactionStatus')} as valuePackStatus`,
            `${CustomerReview.queryColumn('rating')} as rating`,
            `${CustomerReview.queryColumn('comment')} as feedback`,
            `${CustomerThriweUserMapping.queryColumn('userId')} as userId`,
          ])
          .orderBy([
            {
              column: CustomerValuePack.queryColumn('createdAt'),
              order: 'desc',
            },
          ]);
  }

  private async fetchCustomerValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CustomerValuePackCountType[]>;

  private async fetchCustomerValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<CustomerValuePackTransactionQueryDataType[]>;

  private async fetchCustomerValuePackReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CustomerValuePackTransactionQueryDataType[] | CustomerValuePackCountType[]> {
    const { customerCode, customerMobileNumber, airpayId, fromDate, toDate } = queryData;

    const baseQuery = PaymentTransaction.query({ connection: 'pg_read' })
      .from(`${PaymentTransaction.table} as at`)
      .whereBetween(PaymentTransaction.queryColumn('createdAt', 'at'), [fromDate, toDate])
      .innerJoin(Customer.table, Customer.queryColumn('id'), PaymentTransaction.queryColumn('customerId', 'at'))
      .joinRaw(
        `LEFT JOIN ${CustomerReview.table} on ${CustomerReview.queryColumn('customerId')} = ${Customer.queryColumn(
          'id',
        )} and ${CustomerReview.queryColumn('entityId')} = ${PaymentTransaction.queryColumn('valuePackId', 'at')}
        and ${PaymentTransaction.queryColumn('transactionStatus', 'at')} = '${PaymentTransactionStatusEnum.SUCCESS}'`,
      )
      .joinRaw(
        `LEFT JOIN ${
          PaymentWebhookLog.table
        } AS awl ON awl.response->>'TRANSACTIONID' = ${PaymentTransaction.queryColumn('orderId', 'at')}`,
      )
      .joinRaw(
        `LEFT JOIN ${CustomerThriweUserMapping.table} ON ${CustomerThriweUserMapping.queryColumn(
          'customerId',
        )} = ${Customer.queryColumn('id')}`,
      )
      .joinRaw(
        `LEFT JOIN ${CustomerValuePack.table} ON ${CustomerValuePack.queryColumn(
          'orderId',
        )} = ${PaymentTransaction.queryColumn('orderId', 'at')}`,
      )
      .if(customerCode, (ifQuery) => {
        ifQuery.andWhere(Customer.queryColumn('code'), customerCode as string);
      })
      .if(customerMobileNumber, (ifQuery) => {
        ifQuery
          .innerJoin(Mobile.table, Mobile.queryColumn('customerId'), Customer.queryColumn('id'))
          .andWhere(Mobile.queryColumn('mobile'), customerMobileNumber as number);
      })
      .if(airpayId, (ifQuery) => {
        ifQuery.andWhereRaw(`at.meta->'transactionCallbackResponse'->>'APTRANSACTIONID' = '${airpayId}'`);
      });

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery?.offset(options.offset).limit(options.batchSize);
    }

    return options.countOnly
      ? baseQuery
          .pojo<{
            airpayTransactionCount: number;
            airpayWebhookLogCount: number;
          }>()
          .count('at.*', 'airpayTransactionCount')
          .count('awl.*', 'airpayWebhookLogCount')
      : baseQuery
          .pojo<CustomerValuePackTransactionQueryDataType>()
          .select([
            `${Customer.queryColumn('code')} as customerCode`,
            `${Customer.queryColumn('createdAt')} as customerCreatedAt`,
            `${Customer.queryColumn('utmOrgCode')} as utmOrgCode`,
            `${PaymentTransaction.queryColumn('valuePackId', 'at')} as valuePackId`,
            `${PaymentTransaction.queryColumn('createdAt', 'at')} as transactionCreatedAt`,
            `${PaymentTransaction.queryColumn('meta', 'at')} as transactionMeta`,
            `${PaymentTransaction.queryColumn('transactionStatus', 'at')} as paymentStatus`,
            `${PaymentTransaction.queryColumn('isRefunded', 'at')} as isRefunded`,
            `${PaymentTransaction.queryColumn('orderId', 'at')} as orderId`,
            `${PaymentWebhookLog.queryColumn('response', 'awl')} as response`,
            `${CustomerReview.queryColumn('rating')} as rating`,
            `${CustomerReview.queryColumn('comment')} as feedback`,
            `${CustomerThriweUserMapping.queryColumn('userId')} as userId`,
            `${CustomerValuePack.queryColumn('transactionStatus')} as valuePackStatus`,
            Database.rawQuery(
              `(select count(atb.*) from ${PaymentTransaction.table} atb where atb.customer_id = at.customer_id and atb.transaction_status = '${PaymentTransactionStatusEnum.SUCCESS}') as "purchaseCount"`,
            ),
          ])
          .orderBy([
            {
              column: PaymentTransaction.queryColumn('createdAt', 'at'),
              order: 'desc',
            },
            {
              column: PaymentWebhookLog.queryColumn('createdAt', 'awl'),
              order: 'desc',
            },
          ]);
  }

  private async fetchCustomerWelcomeOfferReportData(
    queryData: SbmCustomerWelcomeOfferQueryDataType,
    options: {
      countOnly: boolean;
    },
  ): Promise<CountType[]>;

  private async fetchCustomerWelcomeOfferReportData(
    queryData: SbmCustomerWelcomeOfferQueryDataType,
    options: {
      offset: number;
      limit: number;
    },
  ): Promise<SbmCustomerWelcomeOfferDataType[]>;

  private async fetchCustomerWelcomeOfferReportData(
    queryData: SbmCustomerWelcomeOfferQueryDataType,
    options: {
      limit?: number;
      offset?: number;
      countOnly?: boolean;
    },
  ): Promise<CountType[] | SbmCustomerWelcomeOfferDataType[]> {
    const { customerCode, customerMobileNumber, welcomeOfferPromoCode, fromDate, toDate } = queryData;

    const baseQuery = SbmCustomerWelcomeOffer.query({ connection: 'pg_read' })
      .whereNotNull(SbmCustomerWelcomeOffer.queryColumn('customerId'))
      .leftJoin(Customer.table, SbmCustomerWelcomeOffer.queryColumn('customerId'), Customer.queryColumn('id'))
      .leftJoin(
        SbmCustomerDetail.table,
        SbmCustomerWelcomeOffer.queryColumn('customerId'),
        SbmCustomerDetail.queryColumn('customerId'),
      )
      .leftJoin(Mobile.table, SbmCustomerWelcomeOffer.queryColumn('customerId'), Mobile.queryColumn('customerId'))
      .whereBetween(SbmCustomerWelcomeOffer.queryColumn('offerSelectedDate'), [fromDate, toDate])
      .if(customerCode, (ifQuery) => {
        ifQuery.where(Customer.queryColumn('code'), customerCode as string);
      })
      .if(welcomeOfferPromoCode, (ifQuery) => {
        ifQuery.where(SbmCustomerWelcomeOffer.queryColumn('promoCode'), welcomeOfferPromoCode as string);
      })
      .if(customerMobileNumber, (ifQuery) => {
        ifQuery.where(Mobile.queryColumn('mobile'), customerMobileNumber as number);
      });

    if (options?.offset !== undefined && options?.limit && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.limit);
    }

    return options.countOnly
      ? baseQuery.count('*').pojo<CountType>()
      : baseQuery
          .pojo<SbmCustomerWelcomeOfferDataType>()
          .select([
            `${Customer.queryColumn('code')} AS customerCode`,
            `${Mobile.queryColumn('mobile')} AS mobile`,
            `${SbmCustomerDetail.queryColumn('status')} AS sbmStatus`,
            `${SbmCustomerWelcomeOffer.queryColumn('offer')} AS selectedOffer`,
            `${SbmCustomerWelcomeOffer.queryColumn('offerSelectedDate')} AS offerSelectedDate`,
          ])
          .orderBy(SbmCustomerWelcomeOffer.queryColumn('createdAt'), 'desc');
  }

  private async fetchSpenseCallbackReportData(
    queryData: SpenseCallbackQueryDataType,
    options: {
      countOnly: boolean;
    },
  ): Promise<CountType[]>;

  private async fetchSpenseCallbackReportData(
    queryData: SpenseCallbackQueryDataType,
    options: {
      offset: number;
      limit: number;
    },
  ): Promise<SbmSpenseCallbackDataType[]>;

  private async fetchSpenseCallbackReportData(
    queryData: SpenseCallbackQueryDataType,
    options: {
      limit?: number;
      offset?: number;
      countOnly?: boolean;
    },
  ): Promise<CountType[] | SbmSpenseCallbackDataType[]> {
    const { spenseWebhookName, customerCode, fromDate, toDate } = queryData;

    if (options?.countOnly) {
      const count = await SpenseCallbackService.getSpenseCallbackReportCount({
        fromDate,
        toDate,
        spenseWebhookName,
        customerCode,
      });
      return [{ count }];
    }

    const rows = await SpenseCallbackService.getSpenseCallbackReport(
      { fromDate, toDate, spenseWebhookName, customerCode },
      { offset: options?.offset ?? 0, limit: options?.limit ?? 0 },
    );
    return rows as unknown as SbmSpenseCallbackDataType[];
  }

  private async fetchDcbSpenseCallbackReportData(
    queryData: DcbSpenseCallbackQueryDataType,
    options: {
      countOnly: boolean;
    },
  ): Promise<CountType[]>;

  private async fetchDcbSpenseCallbackReportData(
    queryData: DcbSpenseCallbackQueryDataType,
    options: {
      offset: number;
      limit: number;
    },
  ): Promise<DcbSpenseCallbackDataType[]>;

  private async fetchDcbSpenseCallbackReportData(
    queryData: DcbSpenseCallbackQueryDataType,
    options: {
      limit?: number;
      offset?: number;
      countOnly?: boolean;
    },
  ): Promise<CountType[] | DcbSpenseCallbackDataType[]> {
    const { dcbSpenseWebhookName, customerCode, fromDate, toDate } = queryData;

    const baseQuery = DcbTimeline.query({ connection: 'pg_read' })
      .leftJoin(Customer.table, Customer.queryColumn('id'), DcbTimeline.queryColumn('customerId'))
      .leftJoin(
        DcbCustomerDetail.table,
        DcbCustomerDetail.queryColumn('customerId'),
        DcbTimeline.queryColumn('customerId'),
      )
      .leftJoin(BureauReport.table, BureauReport.queryColumn('customerId'), DcbTimeline.queryColumn('customerId'))
      .if(fromDate && toDate, (ifQuery) => {
        ifQuery.whereBetween(`${DcbTimeline.queryColumn('createdAt')}`, [fromDate as string, toDate as string]);
      })
      .if(dcbSpenseWebhookName, (ifQuery) => {
        ifQuery.where(DcbTimeline.queryColumn('eventName'), dcbSpenseWebhookName as string);
      })
      .if(customerCode, (ifQuery) => {
        ifQuery.where(Customer.queryColumn('code'), customerCode as string);
      });

    if (options?.offset !== undefined && options?.limit && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.limit);
    }

    return options && options.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<DcbSpenseCallbackDataType>()
          .leftJoin(Mobile.table, Mobile.queryColumn('customerId'), Customer.queryColumn('id'))
          .select([
            Database.raw(`CONCAT('#', ${DcbTimeline.queryColumn('customerId')}) as customer_id`),
            `${Customer.queryColumn('code')} as code`,
            `${Customer.queryColumn('fullName')} as full_name`,
            Database.raw(`${Customer.queryColumn('meta')} ->> 'bureauRating' as bureau_rating`),
            Database.raw(`CONCAT('#', ${DcbCustomerDetail.queryColumn('credilioLeadId')}) as credilio_lead_id`),
            `${DcbTimeline.queryColumn('eventName')} as event_name`,
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'code' as event_code`),
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'type' as event_type`),
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'message' as event_message`),
            Database.raw(`${DcbTimeline.queryColumn('response')} -> 'event' -> 'data' ->> 'status' as event_status`),
            Database.raw(`${DcbTimeline.queryColumn('response')} as response`),

            `${DcbTimeline.queryColumn('status')} as  status`,
            `${DcbTimeline.queryColumn('subStatus')} as sub_status`,
            Database.raw(`To_char(${DcbTimeline.queryColumn('createdAt')} + '5:30', 'DD/MM/YYYY' ) as create_date`),
            Database.raw(`To_char(${DcbTimeline.queryColumn('createdAt')} + '5:30', 'HH12:MI:SS PM' ) as create_time`),
            Database.raw(
              `CASE WHEN Row_number() over (PARTITION BY ${DcbTimeline.queryColumn(
                'customerId',
              )} ORDER BY ${DcbTimeline.queryColumn('createdAt')} DESC) = 1 THEN 'TRUE' ELSE 'FALSE' END as is_last`,
            ),
          ])
          .orderByRaw(`COALESCE(${DcbTimeline.queryColumn('id')}) DESC`);
  }

  private filterData(eventData: Record<string, unknown>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    const keysToRemove = ['phone', 'email', 'gender', 'address', 'dob', 'name'];

    for (const [key, value] of Object.entries(eventData)) {
      if (keysToRemove.includes(key.toLowerCase())) {
        continue;
      }

      if (_.isPlainObject(value)) {
        data[key] = this.filterData(value as Record<string, unknown>);
      } else if (value && _.isArray(value)) {
        data[key] = value.map((item) => (_.isObject(item) ? this.filterData(item as Record<string, unknown>) : item));
      } else {
        data[key] = value;
      }
    }

    return data;
  }

  private async fetchCustomerSbmSummaryReportData(
    queryData: CustomerSbmSummaryQueryDataType,
    options: {
      countOnly: boolean;
    },
  ): Promise<CountType[]>;

  private async fetchCustomerSbmSummaryReportData(
    queryData: CustomerSbmSummaryQueryDataType,
    options: {
      offset: number;
      limit: number;
    },
  ): Promise<CustomerSummaryQueryResponseDataType[]>;

  private async fetchCustomerSbmSummaryReportData(
    queryData: CustomerSbmSummaryQueryDataType,
    options: {
      limit?: number;
      offset?: number;
      countOnly?: boolean;
    },
  ): Promise<CountType[] | CustomerSummaryQueryResponseDataType[]> {
    const { customerCode, customerMobileNumber, customerSbmSummaryReportType, fromDate, toDate } = queryData;

    const baseQuery = CustomerSbmSummary.query({ connection: 'pg_read' })
      .leftJoin(Customer.table, CustomerSbmSummary.queryColumn('customerId'), Customer.queryColumn('id'))
      .leftJoin(Mobile.table, CustomerSbmSummary.queryColumn('customerId'), Mobile.queryColumn('customerId'))
      .leftJoin(
        SbmCustomerDetail.table,
        CustomerSbmSummary.queryColumn('customerId'),
        SbmCustomerDetail.queryColumn('customerId'),
      );

    if (customerCode) {
      baseQuery.where(Customer.queryColumn('code'), customerCode as string);
    }

    if (customerMobileNumber) {
      baseQuery.where(Mobile.queryColumn('mobile'), customerMobileNumber as number);
    }

    if (customerSbmSummaryReportType === CustomerSbmSummaryReportTypeEnum.DISPATCHED) {
      baseQuery.whereBetween(CustomerSbmSummary.queryColumn('dispatchDate'), [fromDate, toDate]);
    } else if (customerSbmSummaryReportType === CustomerSbmSummaryReportTypeEnum.CLOSED) {
      baseQuery.whereBetween(CustomerSbmSummary.queryColumn('cardClosedDate'), [fromDate, toDate]);
    } else if (customerSbmSummaryReportType === CustomerSbmSummaryReportTypeEnum.PAYMENT_DUE) {
      baseQuery
        .whereNotNull(CustomerSbmSummary.queryColumn('paymentDueAmount'))
        .andWhereBetween(CustomerSbmSummary.queryColumn('createdAt'), [fromDate, toDate]);
    } else if (customerSbmSummaryReportType === CustomerSbmSummaryReportTypeEnum.CARD_ISSUED) {
      baseQuery.whereBetween(CustomerSbmSummary.queryColumn('cardIssuedDate'), [fromDate, toDate]);
    } else {
      baseQuery.whereBetween(CustomerSbmSummary.queryColumn('createdAt'), [fromDate, toDate]);
    }

    if (options?.offset !== undefined && options?.limit && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.limit);
    }

    return options.countOnly
      ? baseQuery.count('*').pojo<CountType>()
      : baseQuery
          .pojo<CustomerSummaryQueryResponseDataType>()
          .select([
            `${CustomerSbmSummary.queryColumn('customerId')} AS customerId`,
            `${CustomerSbmSummary.queryColumn('creditLimit')} AS creditLimit`,
            `${CustomerSbmSummary.queryColumn('maritalStatus')} AS maritalStatus`,
            `${CustomerSbmSummary.queryColumn('referer')} AS referer`,
            `${CustomerSbmSummary.queryColumn('utmSource')} AS utmSource`,
            `${CustomerSbmSummary.queryColumn('utmCampaign')} AS utmCampaign`,
            `${CustomerSbmSummary.queryColumn('age')} AS age`,
            `${CustomerSbmSummary.queryColumn('gender')} AS gender`,
            `${CustomerSbmSummary.queryColumn('permanentAddress')} AS permanentAddress`,
            `${CustomerSbmSummary.queryColumn('presentAddress')} AS presentAddress`,
            `${CustomerSbmSummary.queryColumn('pincode')} AS pincode`,
            `${CustomerSbmSummary.queryColumn('cardIssuedDate')} AS cardIssuedDate`,
            `${CustomerSbmSummary.queryColumn('virtualCardActivated')} AS virtualCardActivated`,
            `${CustomerSbmSummary.queryColumn('physicalCardEligible')} AS physicalCardEligible`,
            `${CustomerSbmSummary.queryColumn('dispatchDate')} AS dispatchDate`,
            `${CustomerSbmSummary.queryColumn('awb')} AS awb`,
            `${CustomerSbmSummary.queryColumn('physicalCardActivated')} AS physicalCardActivated`,
            `${CustomerSbmSummary.queryColumn('cardClosed')} AS cardClosed`,
            `${CustomerSbmSummary.queryColumn('cardClosedDate')} AS cardClosedDate`,
            `${CustomerSbmSummary.queryColumn('cardBlocked')} AS cardBlocked`,
            `${CustomerSbmSummary.queryColumn('statementGeneratedDate')} AS statementGeneratedDate`,
            `${CustomerSbmSummary.queryColumn('billPaid')} AS billPaid`,
            `${CustomerSbmSummary.queryColumn('paymentDueStatus')} AS paymentDueStatus`,
            `${CustomerSbmSummary.queryColumn('paymentDueAmount')} AS paymentDueAmount`,
            `${CustomerSbmSummary.queryColumn('cardUtilization')} AS cardUtilization`,
            `${CustomerSbmSummary.queryColumn('dpd')} AS dpd`,
            `${CustomerSbmSummary.queryColumn('statusChangeDate')} AS statusChangeDate`,
            `${CustomerSbmSummary.queryColumn('billingCycleChanged')} AS billingCycleChanged`,
            `${CustomerSbmSummary.queryColumn('transactionsEnabled')} AS transactionsEnabled`,
            `${CustomerSbmSummary.queryColumn('numberOfTransactions')} AS numberOfTransactions`,
            `${CustomerSbmSummary.queryColumn('totalTransactionAmount')} AS totalTransactionAmount`,
            `${CustomerSbmSummary.queryColumn('atmTransactionAmount')} AS atmTransactionAmount`,
            `${CustomerSbmSummary.queryColumn('onlineTransactionAmount')} AS onlineTransactionAmount`,
            `${CustomerSbmSummary.queryColumn('domesticAtmEnabled')} AS domesticAtmEnabled`,
            `${CustomerSbmSummary.queryColumn('domesticPosEnabled')} AS domesticPosEnabled`,
            `${CustomerSbmSummary.queryColumn('domesticOnlineEnabled')} AS domesticOnlineEnabled`,
            `${CustomerSbmSummary.queryColumn('domesticContactlessEnabled')} AS domesticContactlessEnabled`,
            `${CustomerSbmSummary.queryColumn('internationalAtmEnabled')} AS internationalAtmEnabled`,
            `${CustomerSbmSummary.queryColumn('internationalPosEnabled')} AS internationalPosEnabled`,
            `${CustomerSbmSummary.queryColumn('internationalOnlineEnabled')} AS internationalOnlineEnabled`,
            `${CustomerSbmSummary.queryColumn('internationalContactlessEnabled')} AS internationalContactlessEnabled`,
            `${CustomerSbmSummary.queryColumn('internationalEnabled')} AS internationalEnabled`,
            `${CustomerSbmSummary.queryColumn('dynamicCurrencyConversion')} AS dynamicCurrencyConversion`,
            `${CustomerSbmSummary.queryColumn('topUpsDone')} AS topUpsDone`,
            `${CustomerSbmSummary.queryColumn('totalTopUps')} AS totalTopUps`,
            `${CustomerSbmSummary.queryColumn('fdSuccessDate')} AS fdSuccessDate`,
            `${CustomerSbmSummary.queryColumn('fdRefundDate')} AS fdRefundDate`,
            `${CustomerSbmSummary.queryColumn('fdCreatedDate')} AS fdCreatedDate`,
            `${CustomerSbmSummary.queryColumn('kycInitiatedDate')} AS kycInitiatedDate`,
            `${CustomerSbmSummary.queryColumn('kycCompletedDate')} AS kycCompletedDate`,
            `${CustomerSbmSummary.queryColumn('vkycAttempt')} AS vkycAttempt`,
            `${CustomerSbmSummary.queryColumn('refundCount')} AS refundCount`,
            `${CustomerSbmSummary.queryColumn('threshold')} AS threshold`,
            `${CustomerSbmSummary.queryColumn('totalUtilized')} AS totalUtilized`,
            `${CustomerSbmSummary.queryColumn('totalUtilization')} AS totalUtilization`,
            `${CustomerSbmSummary.queryColumn('availableLimit')} AS availableLimit`,
            `${Customer.queryColumn('code')} AS code`,
            `${Customer.queryColumn('fullName')} AS fullName`,
            `${Mobile.queryColumn('mobile')} AS mobile`,
          ])
          .orderBy(CustomerSbmSummary.queryColumn('createdAt'), 'desc');
  }

  private async fetchCustomerSbmTransactionLedgerReportData(
    queryData: CustomerSbmTransactionLedgerQueryDataType,
    options: {
      countOnly: boolean;
    },
  ): Promise<CountType[]>;

  private async fetchCustomerSbmTransactionLedgerReportData(
    queryData: CustomerSbmTransactionLedgerQueryDataType,
    options: {
      offset: number;
      limit: number;
    },
  ): Promise<CustomerSbmTransactionLedgerResponseDataType[]>;

  private async fetchCustomerSbmTransactionLedgerReportData(
    queryData: CustomerSbmTransactionLedgerQueryDataType,
    options: {
      limit?: number;
      offset?: number;
      countOnly?: boolean;
    },
  ): Promise<CountType[] | CustomerSbmTransactionLedgerResponseDataType[]> {
    const { customerCode, fromDate, toDate } = queryData;

    const baseQuery = CustomerSbmTransactionLedger.query({ connection: 'pg_read' })
      .leftJoin(Customer.table, CustomerSbmTransactionLedger.queryColumn('customerId'), Customer.queryColumn('id'))
      .leftJoin(Mobile.table, CustomerSbmTransactionLedger.queryColumn('customerId'), Mobile.queryColumn('customerId'))
      .leftJoin(
        SbmCustomerDetail.table,
        CustomerSbmTransactionLedger.queryColumn('customerId'),
        SbmCustomerDetail.queryColumn('customerId'),
      )
      .whereBetween(CustomerSbmTransactionLedger.queryColumn('createdAt'), [fromDate, toDate]);

    if (customerCode) {
      baseQuery.where(Customer.queryColumn('code'), customerCode as string);
    }

    if (options?.offset !== undefined && options?.limit && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.limit);
    }

    return options.countOnly
      ? baseQuery.count('*').pojo<CountType>()
      : baseQuery
          .pojo<CustomerSbmTransactionLedgerResponseDataType>()
          .select([
            `${CustomerSbmTransactionLedger.queryColumn('customerId')} AS customerId`,
            `${CustomerSbmTransactionLedger.queryColumn('type')} AS type`,
            `${CustomerSbmTransactionLedger.queryColumn('type')} AS type`,
            `${CustomerSbmTransactionLedger.queryColumn('subType')} AS subType`,
            `${CustomerSbmTransactionLedger.queryColumn('utilizationReceived')} AS utilizationReceived`,
            `${CustomerSbmTransactionLedger.queryColumn('threshold')} AS threshold`,
            `${CustomerSbmTransactionLedger.queryColumn('creditLimit')} AS creditLimit`,
            `${CustomerSbmTransactionLedger.queryColumn('transactionValue')} AS transactionValue`,
            `${CustomerSbmTransactionLedger.queryColumn('totalUtilized')} AS totalUtilized`,
            `${CustomerSbmTransactionLedger.queryColumn('totalUtilization')} AS totalUtilization`,
            `${CustomerSbmTransactionLedger.queryColumn('availableLimit')} AS availableLimit`,
            `${CustomerSbmTransactionLedger.queryColumn('createdAt')} AS createdDate`,
            `${CustomerSbmTransactionLedger.queryColumn('isManualEntry')} AS isManualEntry`,
            `${Customer.queryColumn('code')} AS code`,
            `${Customer.queryColumn('fullName')} AS fullName`,
            `${Mobile.queryColumn('mobile')} AS mobile`,
          ])
          .orderBy([
            {
              column: CustomerSbmTransactionLedger.queryColumn('customerId'),
            },
            {
              column: CustomerSbmTransactionLedger.queryColumn('createdAt'),
              order: 'desc',
            },
          ]);
  }

  public async processCustomerRewardReport({
    adminReportDownloadLog,
    customerCode,
    customerMobileNumber,
    transactionId,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;

    return this.generateCustomerRewardReport({ fromDate, toDate, customerCode, customerMobileNumber, transactionId });
  }

  public async generateCustomerRewardReport({
    fromDate,
    toDate,
    customerCode,
    customerMobileNumber,
    isRewardSuccessReport,
    transactionId,
  }: {
    fromDate: string;
    toDate: string;
    customerCode?: string;
    customerMobileNumber?: number;
    isRewardSuccessReport?: boolean;
    transactionId?: number;
  }): Promise<string> {
    const batchSize = 1000;

    const [{ airpayTransactionCount }] = await this.fetchCustomerRewardReportData(
      {
        fromDate,
        toDate,
        customerCode,
        customerMobileNumber,
        isRewardSuccessReport,
        transactionId,
      },
      {
        countOnly: true,
      },
    );

    const count = airpayTransactionCount;

    const fileName = `customer-reward-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;
    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchRewardReportDataType = {
      'Customer ID': null,
      'Customer Mobile Number': null,
      'Brand Name': null,
      'Voucher Partner': null,
      'Voucher Denomination': null,
      'Product Code': null,
      'Order Id': null,
      'Payment Gateway': null,
      'Date of Purchase': null,
      'Time of Purchase': null,
      'Unique ID/Order ID': null,
      Discount: null,
      'Cost to Credilio': null,
      'Amount Paid': null,
      'Coins Redeemed': null,
      'Available Balance Before Txn': null,
      'Available Balance After Txn': null,
      'Payment Status': null,
      'Voucher redemption status': null,
      'SBM Card Issued': null,
      'DCB Card Issued': null,
      'YES Card Issued': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);

    for (let i = 0; i < loopSize; i++) {
      const offset = i * batchSize;
      const customerRewardTransactionData = await this.fetchCustomerRewardReportData(
        { fromDate, toDate, customerCode, customerMobileNumber, transactionId, isRewardSuccessReport },
        { offset, batchSize },
      );

      for (const [index, customerRewardTransaction] of customerRewardTransactionData.entries()) {
        const voucherMaster = customerRewardTransaction.voucherMaster;
        const purchaseDateTime = customerRewardTransaction.rewardCreatedAt
          ? DateTime.fromJSDate(customerRewardTransaction.rewardCreatedAt)
          : null;
        const purchaseDate = purchaseDateTime?.toFormat('dd/MM/yyyy') || '';
        const purchaseTime = purchaseDateTime?.toFormat('HH:mm:ss') || '';
        const row = {
          'Customer ID': customerRewardTransaction.customerCode,
          'Customer Mobile Number': customerRewardTransaction.customerMobileNumber,
          'Brand Name': voucherMaster.brandName,
          'Voucher Partner': voucherMaster.partner,
          'Voucher Denomination': voucherMaster.denomination,
          'Product Code': voucherMaster.productCode,
          'Order Id': customerRewardTransaction.orderId,
          'Payment Gateway': customerRewardTransaction?.paymentGateway || '',
          'Date of Purchase': purchaseDate,
          'Time of Purchase': purchaseTime,
          'Unique ID/Order ID': customerRewardTransaction.customerRewardsOrderId,
          Discount: `${voucherMaster.savings} %`,
          'Cost to Credilio': voucherMaster.costToCredilio,
          'Amount Paid': customerRewardTransaction.amountPaid,
          'Coins Redeemed': customerRewardTransaction.coinsRedeemed,
          'Available Balance Before Txn': customerRewardTransaction.balanceBeforeTxn,
          'Available Balance After Txn': customerRewardTransaction.balanceAfterTxn,
          'Payment Status': AirpayPaymentStatusDisplayMapping[customerRewardTransaction.paymentStatus] ?? '',
          'Voucher redemption status':
            RewardStatusDisplayMapping[customerRewardTransaction.rewardAssignmentStatus] ?? '',
          'SBM Card Issued': customerRewardTransaction.sbmCardIssued,
          'DCB Card Issued': customerRewardTransaction.dcbCardIssued,
          'YES Card Issued': customerRewardTransaction.yesCardIssued,
        } as FetchRewardReportDataType;
        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }

    return DocumentService.getCdnLink({ uploadPath, readStream, writeStream, dataUpload });
  }

  private async fetchCustomerRewardReportData(
    queryData: FetchAdminReportQueryType,
    options: { countOnly: boolean },
  ): Promise<CustomerRewardCountType[]>;

  private async fetchCustomerRewardReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize: number; offset: number },
  ): Promise<CustomerRewardTransactionQueryDataType[]>;

  // Migrated to novio-reward-service — the original ran ONE SQL join across
  // PaymentTransaction/RewardsTransaction/CustomerReward, two of which are
  // frozen local tables post-migration (no post-migration purchase was ever
  // visible here). reward-service now owns that join (it has live copies of
  // all three); customer identity (code/mobile) stays a local lookup here,
  // same as it always was — that data never migrated.
  private async fetchCustomerRewardReportData(
    queryData: FetchAdminReportQueryType,
    options: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CustomerRewardTransactionQueryDataType[] | CustomerRewardCountType[]> {
    const { customerCode, customerMobileNumber, transactionId, fromDate, toDate, isRewardSuccessReport } = queryData;

    // customerCode/customerMobileNumber narrow to a single customer in
    // practice (admin investigating one user) — resolved to a customerId
    // locally (novio-api still genuinely owns Customer/Mobile) before asking
    // reward-service, since it has no concept of either field.
    let customerId: number | undefined;
    if (customerCode || customerMobileNumber) {
      const customerQuery = Customer.query().select('id');
      if (customerCode) {
        customerQuery.where('code', customerCode);
      }
      if (customerMobileNumber) {
        customerQuery.whereHas('mobile', (mobileQuery) => {
          mobileQuery.where('mobile', customerMobileNumber);
        });
      }
      const customer = await customerQuery.first();
      // No matching customer — nothing could possibly match downstream,
      // same effective result as the original join finding zero rows.
      if (!customer) {
        return options.countOnly ? [{ airpayTransactionCount: 0 }] : [];
      }
      customerId = customer.id;
    }

    const remoteParams = { fromDate, toDate, customerId, transactionId, isRewardSuccessReport };

    if (options.countOnly) {
      const total = await RewardServiceReadClient.countCustomerRewardReportRows(remoteParams);
      return [{ airpayTransactionCount: total }];
    }

    const remoteRows = await RewardServiceReadClient.fetchCustomerRewardReportRows({
      ...remoteParams,
      offset: options.offset ?? 0,
      limit: options.batchSize ?? 1000,
    });

    if (!remoteRows.length) return [];

    const customerIds = [...new Set(remoteRows.map((r) => r.customerId))];
    const customers = await Customer.query()
      .select('id', 'code')
      .whereIn('id', customerIds)
      .preload('mobile');
    const customerById = new Map(customers.map((c) => [c.id, c]));

    const mapped: CustomerRewardTransactionQueryDataType[] = remoteRows.map((row) => {
      const customer = customerById.get(row.customerId);
      return {
        customerId: row.customerId,
        customerCode: customer?.code ?? '',
        customerMobileNumber: customer?.mobile?.mobile ?? 0,
        amountPaid: row.amountPaid,
        voucherMaster: row.voucherMaster as ModelAttributes<VoucherMaster>,
        coinsRedeemed: row.coinsRedeemed as number,
        balanceBeforeTxn: row.balanceBeforeTxn as number,
        balanceAfterTxn: row.balanceAfterTxn as number,
        paymentStatus: row.paymentStatus as PaymentTransactionStatusEnum,
        rewardAssignmentStatus: row.rewardAssignmentStatus as RewardsStatusEnum,
        orderId: row.orderId,
        paymentGateway: row.paymentGateway as PaymentGatewayEnum | null,
        customerRewardsOrderId: row.customerRewardsOrderId as string,
        rewardCreatedAt: row.rewardCreatedAt ? new Date(row.rewardCreatedAt) : (null as unknown as Date),
        sbmCardIssued: row.sbmCardIssued,
        dcbCardIssued: row.dcbCardIssued,
        yesCardIssued: row.yesCardIssued,
      };
    });
    return mapped;
  }

  // Superseded by the delegate above. Left commented out, not deleted, per
  // this migration's standing convention.
  /*
  private async fetchCustomerRewardReportDataOld(
    queryData: FetchAdminReportQueryType,
    options: { batchSize?: number; offset?: number; countOnly?: boolean },
  ): Promise<CustomerRewardTransactionQueryDataType[] | CustomerRewardCountType[]> {
    const { customerCode, customerMobileNumber, transactionId, fromDate, toDate, isRewardSuccessReport } = queryData;

    const baseQuery = PaymentTransaction.query({ connection: 'pg_read' })
      .from(`${PaymentTransaction.table} as at`)
      .where(PaymentTransaction.queryColumn('productType', 'at'), AirpayTransactionProductTypeEnum.REWARD)
      .whereBetween(PaymentTransaction.queryColumn('createdAt', 'at'), [fromDate, toDate])
      .innerJoin(`${Customer.table} as c`, 'c.id', 'at.customer_id')
      .innerJoin(`${Mobile.table} as m`, 'm.customer_id', 'at.customer_id')
      .innerJoin(`${RewardsTransaction.table} as rt`, 'rt.transaction_id', 'at.id')
      .leftJoin(`${SbmCustomerDetail.table} as sbm`, 'at.customer_id', 'sbm.customer_id')
      .leftJoin(`${DcbCustomerDetail.table} as dcb`, 'at.customer_id', 'dcb.customer_id')
      .leftJoin(`${YesBankCustomerDetail.table} as yb`, 'at.customer_id', 'yb.customer_id')
      .leftJoin(`${CustomerReward.table} as cr`, 'cr.transaction_id', 'at.id')
      .if(customerCode, (ifQuery) => {
        ifQuery.andWhere('c.code', customerCode as string);
      })
      .if(customerMobileNumber, (ifQuery) => {
        ifQuery.andWhere('m.mobile', customerMobileNumber as number);
      })
      .if(transactionId, (ifQuery) => {
        ifQuery.andWhereRaw(`at.meta->'transactionCallbackResponse'->>'APTRANSACTIONID' = ?`, [String(transactionId)]);
      })
      .if(isRewardSuccessReport, (ifQuery) => {
        ifQuery
          .andWhere('at.transaction_status', '=', PaymentTransactionStatusEnum.SUCCESS)
          .andWhere('cr.status', '=', RewardsStatusEnum.ASSIGNED);
      });

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    if (options.countOnly) {
      return baseQuery
        .pojo<{
          airpayTransactionCount: number;
        }>()
        .count('at.* as airpayTransactionCount');
    }

    return baseQuery
      .pojo<CustomerRewardTransactionQueryDataType>()
      .select([
        'c.code as customerCode',
        'm.mobile as customerMobileNumber',
        'at.amount as amountPaid',
        Database.raw(`at.meta->'voucher' as "voucherMaster"`),
        'rt.coins as coinsRedeemed',
        'rt.balance_before as balanceBeforeTxn',
        'rt.balance_after as balanceAfterTxn',
        'at.transaction_status as paymentStatus',
        'cr.status as rewardAssignmentStatus',
        'at.order_id as orderId',
        'at.payment_gateway as paymentGateway',
        'cr.order_id as customerRewardsOrderId',
        'cr.created_at as rewardCreatedAt',
        Database.raw(`CASE WHEN sbm.card_issued = true THEN 'Y' ELSE 'N' END as "sbmCardIssued"`),
        Database.raw(`CASE WHEN dcb.card_issued = true THEN 'Y' ELSE 'N' END as "dcbCardIssued"`),
        Database.raw(`CASE WHEN yb.is_card_issued = true THEN 'Y' ELSE 'N' END as "yesCardIssued"`),
      ])
      .orderBy('c.id', 'asc')
      .orderBy('at.created_at', 'desc');
  }
  */

  private async processCustomerDcbSummaryReport({
    adminReportDownloadLog,
    customerCode,
    customerMobileNumber,
    customerDcbSummaryReportType,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;
    const batchSize = 1000;

    const [{ count }] = await this.fetchCustomerDcbSummaryReportData(
      { fromDate, toDate, customerCode, customerMobileNumber, customerDcbSummaryReportType },
      { countOnly: true },
    );

    const fileName = `customer-dcb-summary-report-${DateTime.local().toFormat(
      'yyyy-MM-dd-HH-mm-ss',
    )}-${Utils.uniqueString(5)}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCustomerDcbSummaryReportType = {
      'Customer ID': null,
      'Customer Code': null,
      'Customer Mobile Number': null,
      'Customer Name': null,
      'Credit Limit': null,
      'Marital Status': null,
      Referer: null,
      'Utm Source': null,
      'Utm Campaign': null,
      Age: null,
      Gender: null,
      'Present Address': null,
      'Permanent Address': null,
      pincode: null,
      'Card Issued Date': null,
      'Virtual Card Activated': null,
      'Physical Card Eligible': null,
      'Dispatch Date': null,
      Awb: null,
      'Physical Card Activated': null,
      'Card Closed': null,
      'Card Blocked': null,
      'Statement Generation Date': null,
      'Bill Paid': null,
      'Payment Due Status': null,
      'Card Utilization': null,
      DPD: null,
      'Status Change Date': null,
      'Pos / Ecom Transaction Amount': null,
      'Domestic Atm Enabled': null,
      'Domestic Pos Enabled': null,
      'Domestic Online Enabled': null,
      'Domestic Contactless Enabled': null,
      'International Atm Enabled': null,
      'International Pos Enabled': null,
      'International online Enabled': null,
      'International Contactless Enabled': null,
      'International Enabled': null,
      'Dynamic Currency Conversion': null,
      'Top Ups Done': null,
      'Total Top ups': null,
      'Total Reward Coins Earned': null,
      'Promotional Reward Coins': null,
      'DCB Reward Coins': null,
      'Total Used Reward Coins': null,
      'Fd Success Date': null,
      'Fd Refund Date': null,
      'Fd Created Date': null,
      'Kyc Initiated Date': null,
      'Kyc Completed Date': null,
      'Vkyc Attempt': null,
      'Refund Count': null,
      Threshold: null,
      'Total Utilized': null,
      'Total Utilization': null,
      'Available Limit': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const customerDcbSummeries = await this.fetchCustomerDcbSummaryReportData(
        { fromDate, toDate, customerCode, customerMobileNumber, customerDcbSummaryReportType },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, data] of customerDcbSummeries.entries()) {
        // const [customerBalance, spentCoins] = await Promise.all([
        //   RewardsService.getCustomerRewardsBalance(data.customerId),
        //   CustomerWalletService.getCustomerCoinsSpent(data.customerId),
        // ]);

        const row: FetchCustomerDcbSummaryReportType = {
          'Customer ID': `#${data.customerId}`,
          'Credit Limit': data.creditLimit,
          'Marital Status': data.maritalStatus ?? null,
          Referer: data.referer ?? null,
          'Utm Source': data.utmSource ?? null,
          'Utm Campaign': data.utmCampaign ?? null,
          Age: data.age ?? null,
          Gender: data.gender ?? null,
          'Present Address': data.presentAddress ?? null,
          'Permanent Address': data.permanentAddress ?? null,
          pincode: data.pincode ?? null,
          'Card Issued Date': data?.cardIssuedDate
            ? DateTime.fromJSDate(data.cardIssuedDate).toFormat('yyyy-MM-dd')
            : null,
          'Customer Code': data?.code ?? null,
          'Customer Mobile Number': data?.mobile ? Utils.maskMobile(data.mobile) : null,
          'Customer Name': data?.fullName ?? null,
          'Virtual Card Activated': data.virtualCardActivated ? 'Y' : 'N',
          'Physical Card Eligible': data.physicalCardEligible ? 'Y' : 'N',
          'Dispatch Date': data?.dispatchDate ? DateTime.fromJSDate(data.dispatchDate).toFormat('yyyy-MM-dd') : null,
          Awb: data.awb ?? null,
          'Physical Card Activated': data.physicalCardActivated ? 'Y' : 'N',
          'Card Closed': data.cardClosed ? 'Y' : null,
          'Card Blocked': data.cardBlocked ? 'Y' : 'N',
          'Statement Generation Date': data?.statementGeneratedDate
            ? DateTime.fromJSDate(data.statementGeneratedDate).toFormat('yyyy-MM-dd')
            : null,
          'Bill Paid': data.billPaid ? 'Y' : 'N',
          'Payment Due Status': data.paymentDueStatus ?? null,
          'Card Utilization': data.cardUtilization ? `${data.cardUtilization}%` : null,
          DPD: data.dpd ?? null,
          'Status Change Date': data?.statusChangeDate
            ? DateTime.fromJSDate(data.statusChangeDate).toFormat('yyyy-MM-dd')
            : null,
          'Pos / Ecom Transaction Amount': data.onlineTransactionAmount ?? null,
          'Domestic Atm Enabled': data.domesticAtmEnabled ? 'Y' : 'N',
          'Domestic Pos Enabled': data.domesticPosEnabled ? 'Y' : 'N',
          'Domestic Online Enabled': data.domesticOnlineEnabled ? 'Y' : 'N',
          'Domestic Contactless Enabled': data.domesticContactlessEnabled ? 'Y' : 'N',
          'International Atm Enabled': data.internationalAtmEnabled ? 'Y' : 'N',
          'International Pos Enabled': data.internationalPosEnabled ? 'Y' : 'N',
          'International online Enabled': data.internationalOnlineEnabled ? 'Y' : 'N',
          'International Contactless Enabled': data.internationalContactlessEnabled ? 'Y' : 'N',
          'International Enabled': data.internationalEnabled ? 'Y' : 'N',
          'Dynamic Currency Conversion': data.dynamicCurrencyConversion ? 'Y' : 'N',
          'Top Ups Done': data.topUpsDone ? 'Y' : 'N',
          'Total Top ups': data.totalTopUps ?? null,
          // 'Total Reward Coins Earned': (customerBalance?.coins ?? 0) + (customerBalance?.promoCoins ?? 0),
          // 'Promotional Reward Coins': customerBalance?.promoCoins ?? 0,
          // 'Sbm Reward Coins': customerBalance?.coins ?? 0,
          // 'Total Used Reward Coins': (spentCoins?.coins ?? 0) + (spentCoins?.promotionalCoins ?? 0),
          'Total Reward Coins Earned': 0,
          'Promotional Reward Coins': 0,
          'DCB Reward Coins': 0,
          'Total Used Reward Coins': 0,
          'Fd Success Date': data?.fdSuccessDate
            ? DateTime.fromJSDate(data.fdSuccessDate).toFormat('yyyy-MM-dd')
            : null,
          'Fd Refund Date': data?.fdRefundDate ? DateTime.fromJSDate(data.fdRefundDate).toFormat('yyyy-MM-dd') : null,
          'Fd Created Date': data?.fdCreatedDate
            ? DateTime.fromJSDate(data.fdCreatedDate).toFormat('yyyy-MM-dd')
            : null,
          'Kyc Initiated Date': data?.kycInitiatedDate
            ? DateTime.fromJSDate(data.kycInitiatedDate).toFormat('yyyy-MM-dd')
            : null,
          'Kyc Completed Date': data?.kycCompletedDate
            ? DateTime.fromJSDate(data.kycCompletedDate).toFormat('yyyy-MM-dd')
            : null,
          'Vkyc Attempt': data.vkycAttempt ?? null,
          'Refund Count': data.refundCount ?? null,
          Threshold: data.threshold ?? null,
          'Total Utilized': data.totalUtilized ?? null,
          'Total Utilization': data.totalUtilization ?? null,
          'Available Limit': data.availableLimit ?? null,
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async fetchCustomerDcbTransactionLedgerReportData(
    queryData: CustomerDcbTransactionLedgerQueryDataType,
    options: {
      countOnly: boolean;
    },
  ): Promise<CountType[]>;

  private async fetchCustomerDcbTransactionLedgerReportData(
    queryData: CustomerDcbTransactionLedgerQueryDataType,
    options: {
      offset: number;
      limit: number;
    },
  ): Promise<CustomerDcbTransactionLedgerResponseDataType[]>;

  private async fetchCustomerDcbTransactionLedgerReportData(
    queryData: CustomerDcbTransactionLedgerQueryDataType,
    options: {
      limit?: number;
      offset?: number;
      countOnly?: boolean;
    },
  ): Promise<CountType[] | CustomerDcbTransactionLedgerResponseDataType[]> {
    const { customerCode, fromDate, toDate } = queryData;

    const baseQuery = CustomerDcbTransactionLedger.query()
      .leftJoin(Customer.table, CustomerDcbTransactionLedger.queryColumn('customerId'), Customer.queryColumn('id'))
      .leftJoin(Mobile.table, CustomerDcbTransactionLedger.queryColumn('customerId'), Mobile.queryColumn('customerId'))
      .leftJoin(
        SbmCustomerDetail.table,
        CustomerDcbTransactionLedger.queryColumn('customerId'),
        SbmCustomerDetail.queryColumn('customerId'),
      )
      .whereBetween(CustomerDcbTransactionLedger.queryColumn('createdAt'), [fromDate, toDate]);

    if (customerCode) {
      baseQuery.where(Customer.queryColumn('code'), customerCode as string);
    }

    if (options?.offset !== undefined && options?.limit && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.limit);
    }

    return options.countOnly
      ? baseQuery.count('*').pojo<CountType>()
      : baseQuery
          .pojo<CustomerDcbTransactionLedgerResponseDataType>()
          .select([
            `${CustomerDcbTransactionLedger.queryColumn('customerId')} AS customerId`,
            `${CustomerDcbTransactionLedger.queryColumn('type')} AS type`,
            `${CustomerDcbTransactionLedger.queryColumn('type')} AS type`,
            `${CustomerDcbTransactionLedger.queryColumn('subType')} AS subType`,
            `${CustomerDcbTransactionLedger.queryColumn('utilizationReceived')} AS utilizationReceived`,
            `${CustomerDcbTransactionLedger.queryColumn('threshold')} AS threshold`,
            `${CustomerDcbTransactionLedger.queryColumn('creditLimit')} AS creditLimit`,
            `${CustomerDcbTransactionLedger.queryColumn('transactionValue')} AS transactionValue`,
            `${CustomerDcbTransactionLedger.queryColumn('totalUtilized')} AS totalUtilized`,
            `${CustomerDcbTransactionLedger.queryColumn('totalUtilization')} AS totalUtilization`,
            `${CustomerDcbTransactionLedger.queryColumn('availableLimit')} AS availableLimit`,
            `${CustomerDcbTransactionLedger.queryColumn('createdAt')} AS createdDate`,
            `${CustomerDcbTransactionLedger.queryColumn('isManualEntry')} AS isManualEntry`,
            `${Customer.queryColumn('code')} AS code`,
            `${Customer.queryColumn('fullName')} AS fullName`,
            `${Mobile.queryColumn('mobile')} AS mobile`,
          ])
          .orderBy([
            {
              column: CustomerDcbTransactionLedger.queryColumn('customerId'),
            },
            {
              column: CustomerDcbTransactionLedger.queryColumn('createdAt'),
              order: 'desc',
            },
          ]);
  }

  private async processCustomerDcbTransactionLedgerReport({
    adminReportDownloadLog,
    customerCode,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;
    const batchSize = 1000;

    const [{ count }] = await this.fetchCustomerDcbTransactionLedgerReportData(
      { fromDate, toDate, customerCode },
      { countOnly: true },
    );

    const fileName = `customer-dcb-transaction-ledger-report-${DateTime.local().toFormat(
      'yyyy-MM-dd-HH-mm-ss',
    )}-${Utils.uniqueString(5)}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchCustomerDcbTransactionLedgerType = {
      'Customer ID': null,
      'Customer Code': null,
      'Customer Name': null,
      Type: null,
      'Sub Type': null,
      'Utilization Received': null,
      Threshold: null,
      'Credit limit': null,
      'Transaction Value': null,
      'Total utilized': null,
      'Total utilization Percentage': null,
      'Available Limit': null,
      'Created Date': null,
      'Is Manual Entry': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const customerDcbTransactionsLedger = await this.fetchCustomerDcbTransactionLedgerReportData(
        { fromDate, toDate, customerCode },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, data] of customerDcbTransactionsLedger.entries()) {
        const row: FetchCustomerSbmTransactionLedgerType = {
          'Customer ID': `#${data.customerId}`,
          'Customer Code': data.code,
          'Customer Name': data.fullName,
          Type: data.type,
          'Sub Type': data.subType,
          'Utilization Received': data.utilizationReceived,
          Threshold: data.threshold,
          'Credit limit': data.creditLimit,
          'Transaction Value': data.transactionValue,
          'Total utilized': data.totalUtilized,
          'Total utilization Percentage': data.totalUtilization,
          'Available Limit': data.availableLimit,
          'Created Date': `="${DateTime.fromJSDate(data.createdDate).toFormat('dd/MM/yyyy')}"`,
          'Is Manual Entry': data?.isManualEntry ? 'YES' : '',
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async fetchCustomerDcbSummaryReportData(
    queryData: CustomerDcbSummaryQueryDataType,
    options: {
      countOnly: boolean;
    },
  ): Promise<CountType[]>;

  private async fetchCustomerDcbSummaryReportData(
    queryData: CustomerDcbSummaryQueryDataType,
    options: {
      offset: number;
      limit: number;
    },
  ): Promise<CustomerSummaryQueryResponseDataType[]>;

  private async fetchCustomerDcbSummaryReportData(
    queryData: CustomerDcbSummaryQueryDataType,
    options: {
      limit?: number;
      offset?: number;
      countOnly?: boolean;
    },
  ): Promise<CountType[] | CustomerSummaryQueryResponseDataType[]> {
    const { customerCode, customerMobileNumber, customerDcbSummaryReportType, fromDate, toDate } = queryData;

    const baseQuery = CustomerDcbSummary.query()
      .leftJoin(Customer.table, CustomerDcbSummary.queryColumn('customerId'), Customer.queryColumn('id'))
      .leftJoin(Mobile.table, CustomerDcbSummary.queryColumn('customerId'), Mobile.queryColumn('customerId'))
      .leftJoin(
        DcbCustomerDetail.table,
        CustomerDcbSummary.queryColumn('customerId'),
        DcbCustomerDetail.queryColumn('customerId'),
      );

    if (customerCode) {
      baseQuery.where(Customer.queryColumn('code'), customerCode as string);
    }

    if (customerMobileNumber) {
      baseQuery.where(Mobile.queryColumn('mobile'), customerMobileNumber as number);
    }

    if (customerDcbSummaryReportType === CustomerDcbSummaryReportTypeEnum.DISPATCHED) {
      baseQuery.whereBetween(CustomerDcbSummary.queryColumn('dispatchDate'), [fromDate, toDate]);
    } else if (customerDcbSummaryReportType === CustomerDcbSummaryReportTypeEnum.CLOSED) {
      baseQuery.whereBetween(CustomerDcbSummary.queryColumn('cardClosedDate'), [fromDate, toDate]);
    } else if (customerDcbSummaryReportType === CustomerDcbSummaryReportTypeEnum.PAYMENT_DUE) {
      baseQuery
        .whereNotNull(CustomerDcbSummary.queryColumn('paymentDueAmount'))
        .andWhereBetween(CustomerDcbSummary.queryColumn('createdAt'), [fromDate, toDate]);
    } else if (customerDcbSummaryReportType === CustomerDcbSummaryReportTypeEnum.CARD_ISSUED) {
      baseQuery.whereBetween(CustomerDcbSummary.queryColumn('cardIssuedDate'), [fromDate, toDate]);
    } else {
      baseQuery.whereBetween(CustomerDcbSummary.queryColumn('createdAt'), [fromDate, toDate]);
    }

    if (options?.offset !== undefined && options?.limit && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.limit);
    }

    return options.countOnly
      ? baseQuery.count('*').pojo<CountType>()
      : baseQuery
          .pojo<CustomerSummaryQueryResponseDataType>()
          .select([
            `${CustomerDcbSummary.queryColumn('customerId')} AS customerId`,
            `${CustomerDcbSummary.queryColumn('creditLimit')} AS creditLimit`,
            `${CustomerDcbSummary.queryColumn('maritalStatus')} AS maritalStatus`,
            `${CustomerDcbSummary.queryColumn('referer')} AS referer`,
            `${CustomerDcbSummary.queryColumn('utmSource')} AS utmSource`,
            `${CustomerDcbSummary.queryColumn('utmCampaign')} AS utmCampaign`,
            `${CustomerDcbSummary.queryColumn('age')} AS age`,
            `${CustomerDcbSummary.queryColumn('gender')} AS gender`,
            `${CustomerDcbSummary.queryColumn('permanentAddress')} AS permanentAddress`,
            `${CustomerDcbSummary.queryColumn('presentAddress')} AS presentAddress`,
            `${CustomerDcbSummary.queryColumn('pincode')} AS pincode`,
            `${CustomerDcbSummary.queryColumn('cardIssuedDate')} AS cardIssuedDate`,
            `${CustomerDcbSummary.queryColumn('virtualCardActivated')} AS virtualCardActivated`,
            `${CustomerDcbSummary.queryColumn('physicalCardEligible')} AS physicalCardEligible`,
            `${CustomerDcbSummary.queryColumn('dispatchDate')} AS dispatchDate`,
            `${CustomerDcbSummary.queryColumn('awb')} AS awb`,
            `${CustomerDcbSummary.queryColumn('physicalCardActivated')} AS physicalCardActivated`,
            `${CustomerDcbSummary.queryColumn('cardClosed')} AS cardClosed`,
            `${CustomerDcbSummary.queryColumn('cardClosedDate')} AS cardClosedDate`,
            `${CustomerDcbSummary.queryColumn('cardBlocked')} AS cardBlocked`,
            `${CustomerDcbSummary.queryColumn('statementGeneratedDate')} AS statementGeneratedDate`,
            `${CustomerDcbSummary.queryColumn('billPaid')} AS billPaid`,
            `${CustomerDcbSummary.queryColumn('paymentDueStatus')} AS paymentDueStatus`,
            `${CustomerDcbSummary.queryColumn('paymentDueAmount')} AS paymentDueAmount`,
            `${CustomerDcbSummary.queryColumn('cardUtilization')} AS cardUtilization`,
            `${CustomerDcbSummary.queryColumn('dpd')} AS dpd`,
            `${CustomerDcbSummary.queryColumn('statusChangeDate')} AS statusChangeDate`,
            `${CustomerDcbSummary.queryColumn('billingCycleChanged')} AS billingCycleChanged`,
            `${CustomerDcbSummary.queryColumn('transactionsEnabled')} AS transactionsEnabled`,
            `${CustomerDcbSummary.queryColumn('numberOfTransactions')} AS numberOfTransactions`,
            `${CustomerDcbSummary.queryColumn('totalTransactionAmount')} AS totalTransactionAmount`,
            `${CustomerDcbSummary.queryColumn('atmTransactionAmount')} AS atmTransactionAmount`,
            `${CustomerDcbSummary.queryColumn('onlineTransactionAmount')} AS onlineTransactionAmount`,
            `${CustomerDcbSummary.queryColumn('domesticAtmEnabled')} AS domesticAtmEnabled`,
            `${CustomerDcbSummary.queryColumn('domesticPosEnabled')} AS domesticPosEnabled`,
            `${CustomerDcbSummary.queryColumn('domesticOnlineEnabled')} AS domesticOnlineEnabled`,
            `${CustomerDcbSummary.queryColumn('domesticContactlessEnabled')} AS domesticContactlessEnabled`,
            `${CustomerDcbSummary.queryColumn('internationalAtmEnabled')} AS internationalAtmEnabled`,
            `${CustomerDcbSummary.queryColumn('internationalPosEnabled')} AS internationalPosEnabled`,
            `${CustomerDcbSummary.queryColumn('internationalOnlineEnabled')} AS internationalOnlineEnabled`,
            `${CustomerDcbSummary.queryColumn('internationalContactlessEnabled')} AS internationalContactlessEnabled`,
            `${CustomerDcbSummary.queryColumn('internationalEnabled')} AS internationalEnabled`,
            `${CustomerDcbSummary.queryColumn('dynamicCurrencyConversion')} AS dynamicCurrencyConversion`,
            `${CustomerDcbSummary.queryColumn('topUpsDone')} AS topUpsDone`,
            `${CustomerDcbSummary.queryColumn('totalTopUps')} AS totalTopUps`,
            `${CustomerDcbSummary.queryColumn('fdSuccessDate')} AS fdSuccessDate`,
            `${CustomerDcbSummary.queryColumn('fdRefundDate')} AS fdRefundDate`,
            `${CustomerDcbSummary.queryColumn('fdCreatedDate')} AS fdCreatedDate`,
            `${CustomerDcbSummary.queryColumn('kycInitiatedDate')} AS kycInitiatedDate`,
            `${CustomerDcbSummary.queryColumn('kycCompletedDate')} AS kycCompletedDate`,
            `${CustomerDcbSummary.queryColumn('vkycAttempt')} AS vkycAttempt`,
            `${CustomerDcbSummary.queryColumn('refundCount')} AS refundCount`,
            `${CustomerDcbSummary.queryColumn('threshold')} AS threshold`,
            `${CustomerDcbSummary.queryColumn('totalUtilized')} AS totalUtilized`,
            `${CustomerDcbSummary.queryColumn('totalUtilization')} AS totalUtilization`,
            `${CustomerDcbSummary.queryColumn('availableLimit')} AS availableLimit`,
            `${Customer.queryColumn('code')} AS code`,
            `${Customer.queryColumn('fullName')} AS fullName`,
            `${Mobile.queryColumn('mobile')} AS mobile`,
          ])
          .orderBy(CustomerDcbSummary.queryColumn('createdAt'), 'desc');
  }

  private async processCustomerLeadReport({
    adminReportDownloadLog,
    customerCode,
    customerMobileNumber,
    lender,
    dateFilterType,
  }: ProcessReportType): Promise<string> {
    const fromDate = adminReportDownloadLog.from.toUTC().toSQL() as string;
    const toDate = adminReportDownloadLog.to.toUTC().toSQL() as string;
    const batchSize = 1000;

    const [{ count }] = await this.fetchCustomerLeadReportData(
      { fromDate, toDate, customerCode, customerMobileNumber, lender, dateFilterType },
      { countOnly: true },
    );

    const fileName = `customer-lead-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({
      fileName,
    });

    const data: FetchLeadReportType = {
      'Lead ID': null,
      'Lead Date': null,
      'Advisor Code': null,
      'Assigned Advisor': null,
      'Organization Code': null,
      'Organization Name': null,
      'Current Relationship Manager Name': null,
      'Regional Sales Manager Name': null,
      'Channel Name': null,
      'Display Status': null,
      'Tech Status': null,
      'Current Sub Status': null,
      'Submit Date': null,
      'Card Issued Date': null,
      'Application Type': null,
      UTM_Source: null,
      UTM_Partnername: null,
      UTM_Campaign_Name: null,
      UTM_Org_code: null,
      UTM_Advisor_code: null,
      UTM_AgentId: null,
      UTM_Card: null,
      UTM_Customer_id: null,
      UTM_Apply_for: null,
      UTM_Term: null,
      UTM_Medium: null,
      GCL_Id: null,
      Source: null,
      'novio Customer Code': null,
      'FD Amount': null,
      af_ad: null,
      af_c_id: null,
      af_ad_id: null,
      af_adset: null,
      campaign: null,
      af_channel: null,
      af_adset_id: null,
      media_source: null,
      campaign_type: null,
      advertising_id: null,
      is_retargeting: null,
      Lender: null,
      'Last Payment Date': null,
      'VKYC URL': null,
    };

    if (!count) {
      DocumentService.initiateCSVTransform(data, readStream, writeStream);
    }

    const loopSize = Math.ceil(count / batchSize);
    for (let i = 0; i < loopSize; i++) {
      const leads: CustomerLeadReportResponseDataType[] = await this.fetchCustomerLeadReportData(
        { fromDate, toDate, customerCode, customerMobileNumber, lender, dateFilterType },
        { offset: batchSize * i, limit: batchSize },
      );

      for (const [index, lead] of leads.entries()) {
        const row: FetchLeadReportType = {
          'Lead ID': lead.leadId ? `#${lead.leadId}` : null,
          'Lead Date': Utils.fromUtcToIst(lead.leadDate) ?? null,
          'Advisor Code': lead.advisorCode ?? null,
          'Assigned Advisor': lead.assignedAdvisor ?? null,
          'Organization Code': lead.organizationCode ?? null,
          'Organization Name': lead.organizationName ?? null,
          'Current Relationship Manager Name': lead.currentRelationshipManagerName ?? null,
          'Regional Sales Manager Name': lead.regionalSalesManagerName ?? null,
          'Channel Name': lead.channelName ?? null,
          'Display Status': lead.displayStatus ?? null,
          'Tech Status': lead.techStatus ?? null,
          'Current Sub Status': lead.currentSubStatus ?? null,
          'Submit Date': Utils.fromUtcToIst(lead.submitDate) ?? null,
          'Card Issued Date': Utils.fromUtcToIst(lead.cardIssuedDate) ?? null,
          'Application Type': lead.applicationType ?? null,
          UTM_Source: lead.utmSource ?? null,
          UTM_Partnername: lead.utmPartnerName ?? null,
          UTM_Campaign_Name: lead.utmCampaign ?? null,
          UTM_Org_code: lead.utmOrgCode ?? null,
          UTM_Advisor_code: lead.utmAdvisorCode ?? null,
          UTM_AgentId: lead.utmAgentId ?? null,
          UTM_Card: lead.utmCard ?? null,
          UTM_Customer_id: lead.utmCustomerId ?? null,
          UTM_Apply_for: lead.utmApplyFor ?? null,
          UTM_Term: lead.utmTerm ?? null,
          UTM_Medium: lead.utmMedium ?? null,
          GCL_Id: lead.gclId ?? null,
          Source: lead.source ?? null,
          'novio Customer Code': lead.customerCode ?? null,
          'FD Amount': lead.fdAmount ? String(lead.fdAmount) : null,
          af_ad: lead.afAd ?? null,
          af_c_id: lead.afCId ?? null,
          af_ad_id: lead.afAdId ?? null,
          af_adset: lead.afAdset ?? null,
          campaign: lead.campaign ?? null,
          af_channel: lead.afChannel ?? null,
          af_adset_id: lead.afAdsetId ?? null,
          media_source: lead.mediaSource ?? null,
          campaign_type: lead.campaignType ?? null,
          advertising_id: lead.advertisingId ?? null,
          is_retargeting: lead.isRetargeting ? 'true' : null,
          Lender: lead.lender ?? null,
          'Last Payment Date': Utils.fromUtcToIst(lead.lastPaymentDate) ?? null,
          'VKYC URL': lead.vkycUrl ?? null,
        };

        if (index === 0 && i === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }
    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async processReferEarnReport({
    customerCode,
    customerMobileNumber,
    fromDate,
    toDate,
  }: FetchAdminReportQueryType): Promise<string> {
    const fileName = `refer-earn-referral-report-${DateTime.local().toFormat(
      'yyyy-MM-dd-HH-mm-ss',
    )}-${Utils.uniqueString(5)}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({ fileName });

    const emptyRow: FetchReferEarnReferralReportType = {
      'Referrer Novio ID': null,
      'Referrer Bank Account Type Count': null,
      'Referrer Credit Account Type Count': null,
      'Referrer Latest Bank VPA': null,
      'Referrer Latest VPA Created At': null,
      'Referrer Lender Name': null,
      'Referrer Credilio Lead ID': null,
      'Referrer Journey Start Date': null,
      'Referrer Journey Start Time': null,
      'Referrer Status': null,
      'Referrer Sub Status': null,
      'Referee Novio ID': null,
      'Referee Bank Account Type Count': null,
      'Referee Credit Account Type Count': null,
      'Referee Latest Bank VPA': null,
      'Referee Latest VPA Created At': null,
      'Referee Registration Date': null,
      'Referee Registration Time': null,
      'Referral Date': null,
      'Referee Lender Name': null,
      'Referee Credilio Lead ID': null,
      'Referee Journey Start Date': null,
      'Referee Journey Start Time': null,
      'Referee Status': null,
      'Referee Sub Status': null,
      'Referee Card Issued Date': null,
      'Referee Card Issued Time': null,
      Threshold: null,
      'Campaign Name': null,
      'Referral Number': null,
    };
    const resultSet = await ReferEarnService.getReferEarnAdminDownloadReport({
      fromDate,
      toDate,
      customerCode,
      customerMobileNumber,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: any[] = await resultSet.json();

    if (rows.length === 0) {
      DocumentService.initiateCSVTransform(emptyRow, readStream, writeStream);
    } else {
      for (const [index, row] of rows.entries()) {
        const csvRow: FetchReferEarnReferralReportType = {
          'Referrer Novio ID': row.referrer_novio_id ?? null,
          'Referrer Bank Account Type Count': row.referrer_bank_account_type_count ?? null,
          'Referrer Credit Account Type Count': row.referrer_credit_account_type_count ?? null,
          'Referrer Latest Bank VPA': row.referrer_latest_bank_vpa ?? null,
          'Referrer Latest VPA Created At': row.referrer_latest_vpa_created_at ?? null,
          'Referrer Lender Name': row.referrer_lender_name ?? null,
          'Referrer Credilio Lead ID': row.referrer_credilio_lead_id ?? null,
          'Referrer Journey Start Date': row.referrer_journey_start_date ?? null,
          'Referrer Journey Start Time': row.referrer_journey_start_time ?? null,
          'Referrer Status': row.referrer_status ?? null,
          'Referrer Sub Status': row.referrer_sub_status ?? null,
          'Referee Novio ID': row.referee_novio_id ?? null,
          'Referee Bank Account Type Count': row.referee_bank_account_type_count ?? null,
          'Referee Credit Account Type Count': row.referee_credit_account_type_count ?? null,
          'Referee Latest Bank VPA': row.referee_latest_bank_vpa ?? null,
          'Referee Latest VPA Created At': row.referee_latest_vpa_created_at ?? null,
          'Referee Registration Date': row.referee_registration_date ?? null,
          'Referee Registration Time': row.referee_registration_time ?? null,
          'Referral Date': row.referral_date ?? null,
          'Referee Lender Name': row.referee_lender_name ?? null,
          'Referee Credilio Lead ID': row.referee_credilio_lead_id ?? null,
          'Referee Journey Start Date': row.referee_journey_start_date ?? null,
          'Referee Journey Start Time': row.referee_journey_start_time ?? null,
          'Referee Status': row.referee_status ?? null,
          'Referee Sub Status': row.referee_sub_status ?? null,
          'Referee Card Issued Date': row.referee_card_issued_date ?? null,
          'Referee Card Issued Time': row.referee_card_issued_time ?? null,
          Threshold: row.threshold ?? null,
          'Campaign Name': row.campaign_name ?? null,
          'Referral Number': row.referral_number ?? null,
        };

        if (index === 0) {
          DocumentService.initiateCSVTransform(csvRow, readStream, writeStream);
        }
        readStream.push(csvRow);
      }
    }

    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  private async processOnArrivalReport({ customerCode, fromDate, toDate }: FetchAdminReportQueryType): Promise<string> {
    let whereClause = `WHERE 
      BT.created_at >= '${fromDate}'::timestamp
      AND BT.created_at <= '${toDate}'::timestamp`;

    if (customerCode) {
      whereClause += ` AND C.code = '${customerCode}'`;
    }

    const sql = `
      SELECT 
        COALESCE(NULLIF(BTRIM(BT.flight_details->>'bookingId'),''),'-')AS onarrival_booking_id,
        TO_CHAR(BT.created_at+INTERVAL'5:30','DD/MM/YYYY')AS booking_date,
        COALESCE(NULLIF(BTRIM(PT.meta->'transactionStatusUpdateResponse'->>'TRANSACTIONREASON'),''),NULLIF(BTRIM(PT.meta->'transactionStatusUpdateResponse'->>'REASON'),''),NULLIF(BTRIM(PT.meta->'transactionCallbackResponse'->>'TRANSACTIONREASON'),''),NULLIF(BTRIM(PT.meta->'transactionCallbackResponse'->>'REASON'),''),NULLIF(BTRIM(BT.meta->>'failureReason'),''),NULLIF(BTRIM(BT.meta->>'cancellationReason'),''),'-')AS booking_failure_reason,
        COALESCE(NULLIF(BTRIM(BT.on_arrival_order_id),''),'-')AS onarrival_order_id,COALESCE(NULLIF(BTRIM(BT.booking_status),''),'-')AS booking_status,
        COALESCE(NULLIF(BTRIM(BT.flight_details->'flights'->0->>'pnrNumber'),''),'-')AS pnr_number,
        CASE 
          WHEN(BT.flight_details->>'international')::boolean 
            THEN 'INTERNATIONAL' 
          ELSE 'DOMESTIC' 
        END AS journey_type,
        COALESCE(NULLIF(BTRIM(BT.flight_details->'flights'->0->'segments'->0->'airline'->>'code'),''),'-')AS airline_code,
        COALESCE(TO_CHAR(NULLIF(BT.flight_details->'flights'->0->'segments'->0->'departure'->>'date','')::timestamp,'DD/MM/YYYY'),'-')AS departure_date,
        COALESCE(NULLIF(BTRIM(BT.flight_details->'flights'->0->'segments'->0->'departure'->'airport'->>'iata'),''),'-')AS departure_airport_code,
        COALESCE(TO_CHAR(NULLIF(BT.flight_details->'flights'->0->'segments'->0->'arrival'->>'date','')::timestamp,'DD/MM/YYYY'),'-')AS arrival_date,
        COALESCE(NULLIF(BTRIM(BT.flight_details->'flights'->0->'segments'->0->'arrival'->'airport'->>'iata'),''),'-')AS arrival_airport_code,
        COALESCE((BT.flight_details->'travellerCount'->>'adult')::int,0)+COALESCE((BT.flight_details->'travellerCount'->>'child')::int,0)+COALESCE((BT.flight_details->'travellerCount'->>'infant')::int,0)AS traveller_total_count,
        C.code AS app_user_id,
        (COALESCE(BT.base_fare,0)+COALESCE(BT.tax_amount,0)+COALESCE(BT.convenience_fee,0))AS order_total_amount,
        BT.tax_amount AS tax_amount,
        BT.base_fare AS base_fare,
        BT.final_amount AS amount_paid_in_cash,
        BT.discount_amount AS discount,
        BT.coins_redeemed_value AS redeemed_coins_in_inr,
        BT.discount_amount+BT.coins_redeemed_value AS total_discount,
        BT.transaction_status AS payment_status,
        COALESCE(NULLIF(BTRIM(BT.flight_details->'orderAmount'->'paymentSummary'->>'transactionId'),''),'-')AS payment_txn_id,
        COALESCE(NULLIF(BTRIM(BT.utr),''),'-')AS payment_utr,
        COALESCE(NULLIF(BTRIM(BT.on_arrival_transaction_id),''),'-')AS client_txn_id,
        COALESCE(NULLIF(BTRIM(BT.rrn),''),'-')AS rrn,
        COALESCE((BT.meta->'orderAmount'->>'baggageCharges')::decimal,0)AS baggage_charges,
        COALESCE((BT.meta->'orderAmount'->>'seatCharges')::decimal,0)AS seat_charges,
        COALESCE((BT.meta->'orderAmount'->>'mealCharges')::decimal,0)AS meal_charges,
        CASE 
          WHEN COALESCE((BT.meta->'orderAmount'->>'seatCharges')::decimal,0)>0 
            THEN 'YES' 
          ELSE 'NO' 
        END AS seat,
        CASE 
          WHEN COALESCE((BT.meta->'orderAmount'->>'baggageCharges')::decimal,0)>0 
            THEN 'YES' 
          ELSE 'NO' 
        END AS baggage,
        CASE 
          WHEN COALESCE((BT.meta->'orderAmount'->>'mealCharges')::decimal,0)>0 
            THEN 'YES' 
          ELSE 'NO' 
        END AS meal,
        CASE 
          WHEN BT.transaction_status='REFUNDED' 
            THEN 'REFUNDED' 
          WHEN BT.transaction_status='REFUND_INITIATED' 
            THEN 'REFUND_INITIATED' 
          ELSE'N/A' 
        END AS refund_status,
        COALESCE((BT.meta->'refundDetails'->0->>'refundAmount')::decimal,0)AS total_refund_amount,
        COALESCE(BT.amount_refunded,0)AS refund_amount_in_cash,
        ROUND(COALESCE(BT.coins_refunded,0)::decimal/5,2)AS refund_amount_in_coins_inr,
        BT.convenience_fee AS gross_cf,
        CASE 
          WHEN(BT.meta->'orderAmount'->>'strikeOfConvenienceFee')IS NOT NULL 
            THEN GREATEST(0,(BT.meta->'orderAmount'->>'strikeOfConvenienceFee')::decimal-BT.convenience_fee)
          ELSE 0 
        END AS discount_on_cf,
        BT.convenience_fee AS net_cf_taxable,'-' AS gst_pct,'-' AS gst_amt,BT.final_amount AS total_invoice_amount,
        COALESCE(NULLIF(BTRIM(BT.flight_details->>'tripType'),''),'-')AS trip_type,
        COALESCE(NULLIF(BTRIM(BT.flight_details->'orderAmount'->'paymentSummary'->>'paymentMode'),''),'-')AS payment_amount_using,
        COALESCE(BT.coins_earned,0)AS earned_coin,COALESCE(NULLIF(BTRIM(BT.meta->>'bookingCancelledAt'),''),'-')AS cancelled_on,
        COALESCE(NULLIF(BTRIM(BT.meta->'refundDetails'->0->>'refundReference'),''),'-')AS supplier_cancellation_id,
        COALESCE(NULLIF(BTRIM(BT.meta->'refundDetails'->0->>'refundDate'),''),'-')AS refunded_on,
        CONCAT('#',PT.id)AS transaction_id,COALESCE(NULLIF(BTRIM(PT.order_id),''),'-')AS transaction_order_id,
        COALESCE(NULLIF(BTRIM(PT.transaction_status),''),'-')AS transaction_status,
        COALESCE(PT.amount,0)AS transaction_amount,
        COALESCE(NULLIF(BTRIM(PT.mode_of_payment),''),'-')AS transaction_mode,
        PT.is_refunded AS is_refunded,PT.was_success AS was_success,
        TO_CHAR(PT.created_at+INTERVAL'5:30','DD/MM/YYYY HH24:MI:SS')AS transaction_created_at,
        COALESCE(NULLIF(BTRIM(PT.payment_gateway),''),'-')AS payment_gateway,
        CASE 
          WHEN(SELECT COUNT(*)FROM tbl_booking_transactions BT2 WHERE BT2.customer_id=BT.customer_id AND BT2.id!=BT.id AND BT2.transaction_status NOT IN('INITIATED','FAILED')AND(BT2.payment_cancellation_type!='PAYMENT_TIMEOUT' OR BT2.payment_cancellation_type IS NULL))=0 
            THEN'YES' 
          ELSE'NO' 
        END AS first_booking_flag,
        CASE
          WHEN SCD.status = 'CARD_ISSUED' AND SCS.card_closed = FALSE THEN 'SBM'
          WHEN DCD.status = 'CARD_ISSUED' AND DCS.card_closed = FALSE THEN 'DCB'
          WHEN YBCD.status = 'CARD_ISSUED' THEN 'YES'
          WHEN IOBCD.card_issued = TRUE THEN 'IOB'
          ELSE 'Non carded'
        END AS carded_customer
    FROM
      tbl_booking_transactions BT
      INNER JOIN tbl_customers C ON C.id = BT.customer_id
      INNER JOIN tbl_mobiles M ON M.customer_id = BT.customer_id
      INNER JOIN tbl_payment_transactions PT ON PT.id = BT.transaction_id
      LEFT JOIN tbl_sbm_customer_details SCD ON SCD.customer_id = BT.customer_id
        AND SCD.status = 'CARD_ISSUED'
      LEFT JOIN tbl_customer_sbm_summaries SCS ON SCS.customer_id = BT.customer_id
      LEFT JOIN tbl_dcb_customer_details DCD ON DCD.customer_id = BT.customer_id
        AND DCD.status = 'CARD_ISSUED'
      LEFT JOIN tbl_customer_dcb_summaries DCS ON DCS.customer_id = BT.customer_id
      LEFT JOIN tbl_yes_bank_customer_details YBCD ON YBCD.customer_id = BT.customer_id
        AND YBCD.status = 'CARD_ISSUED'
      LEFT JOIN tbl_iob_customer_details_novio IOBCD ON IOBCD.customer_id = BT.customer_id
        AND IOBCD.card_issued = TRUE
      ${whereClause}
        ORDER BY BT.created_at DESC`;

    const fileName = `on-arrival-report-${DateTime.local().toFormat('yyyy-MM-dd-HH-mm-ss')}-${Utils.uniqueString(
      5,
    )}.csv`;

    const { uploadPath, readStream, writeStream, dataUpload } = await DocumentService.getReportStreams({ fileName });

    const result = await Database.rawQuery(sql);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: any[] = result.rows;

    if (rows.length === 0) {
      DocumentService.initiateCSVTransform({}, readStream, writeStream);
    } else {
      for (const [index, row] of rows.entries()) {
        if (index === 0) {
          DocumentService.initiateCSVTransform(row, readStream, writeStream);
        }
        readStream.push(row);
      }
    }

    return DocumentService.getCdnLink({ uploadPath, dataUpload, writeStream, readStream });
  }

  public async fetchCustomerLeadReportData(
    queryData: CustomerLeadReportQueryDataType,
    options: { countOnly: boolean },
  ): Promise<CountType[]>;

  public async fetchCustomerLeadReportData(
    queryData: CustomerLeadReportQueryDataType,
    options: { offset: number; limit: number },
  ): Promise<CustomerLeadReportResponseDataType[]>;

  public async fetchCustomerLeadReportData(
    queryData: CustomerLeadReportQueryDataType,
    options: { countOnly?: boolean; offset?: number; limit?: number } = {},
  ): Promise<CountType[] | CustomerLeadReportResponseDataType[]> {
    const { fromDate, toDate, customerCode, customerMobileNumber, lender, dateFilterType } = queryData;
    const isLastPaymentDateFilter = dateFilterType === LeadReportDateFilterTypeEnum.LAST_PAYMENT_DATE;
    const isCardIssuedDateFilter = dateFilterType === LeadReportDateFilterTypeEnum.CARD_ISSUED_DATE;

    const getDateColumn = (
      detailTable: string,
      columnBase: string | ReturnType<typeof Database.raw>,
      onboardingSummaryTable?: string,
    ): string | ReturnType<typeof Database.raw> => {
      if (isCardIssuedDateFilter) {
        if (detailTable === SbmCustomerDetail.table) {
          return SbmCustomerDetail.queryColumn('cardIssuedDate');
        }
        if (detailTable === DcbCustomerDetail.table) {
          return DcbCustomerDetail.queryColumn('cardIssuedDate');
        }
        if (detailTable === YesBankCustomerDetail.table) {
          return YesBankCustomerDetail.queryColumn('cardIssuedDate');
        }
      }
      if (isLastPaymentDateFilter && onboardingSummaryTable) {
        return `${onboardingSummaryTable}.last_fd_payment_date`;
      }
      return columnBase;
    };

    // Replaces the old pre/post-cutoff UNION: both branches selected identical
    // aliases, so a CASE WHEN lets each lender query scan its table once instead of twice.
    const attributionCaseSelects = (
      detailTable: string,
      createdAtColumn: string,
      gclIdCustomerExpr: string,
    ): ReturnType<typeof Database.raw>[] => {
      const customerMeta = (field: string): string => `${Customer.table}.meta->>'${field}'`;
      const customerUtm = (field: string): string => `${Customer.table}.meta->'utm'->>'${field}'`;
      const leadAttributions = (field: string): string => `${detailTable}.meta->'leadAttributions'->>'${field}'`;
      const leadAttributionsUtm = (field: string): string =>
        `${detailTable}.meta->'leadAttributions'->'utm'->>'${field}'`;
      const caseSelect = (alias: string, customerExpr: string, lenderExpr: string): ReturnType<typeof Database.raw> =>
        Database.raw(
          `CASE WHEN ${createdAtColumn} < '${LEAD_ATTRIBUTION_CUTOFF}'::timestamptz THEN ${customerExpr} ELSE ${lenderExpr} END AS "${alias}"`,
        );

      return [
        caseSelect('utmSource', Customer.queryColumn('utmSource'), leadAttributions('utmSource')),
        caseSelect('utmCampaign', Customer.queryColumn('utmCampaign'), leadAttributions('utmCampaign')),
        caseSelect('utmPartnerName', customerMeta('utmPartnerName'), leadAttributionsUtm('utmPartnerName')),
        caseSelect('utmOrgCode', customerMeta('utmOrgCode'), leadAttributionsUtm('utmOrgCode')),
        caseSelect('utmAdvisorCode', customerMeta('utmAdvisorCode'), leadAttributionsUtm('utmAdvisorCode')),
        caseSelect('utmAgentId', customerMeta('utmAgentId'), leadAttributionsUtm('utmAgentId')),
        caseSelect('utmCard', customerMeta('utmCard'), leadAttributionsUtm('utmCard')),
        caseSelect('utmCustomerId', customerMeta('utmCustomerId'), leadAttributionsUtm('utmCustomerId')),
        caseSelect('utmApplyFor', customerMeta('utmApplyFor'), leadAttributionsUtm('utmApplyFor')),
        caseSelect('utmTerm', customerMeta('utmTerm'), leadAttributionsUtm('utmTerm')),
        caseSelect('utmMedium', customerMeta('utmMedium'), leadAttributionsUtm('utmMedium')),
        caseSelect('gclId', gclIdCustomerExpr, leadAttributionsUtm('gclId')),
        caseSelect('afAd', customerUtm('afAd'), leadAttributionsUtm('afAd')),
        caseSelect('afCId', customerUtm('afCId'), leadAttributionsUtm('afCId')),
        caseSelect('afAdId', customerUtm('afAdId'), leadAttributionsUtm('afAdId')),
        caseSelect('afAdset', customerUtm('afAdset'), leadAttributionsUtm('afAdset')),
        caseSelect('campaign', customerUtm('campaign'), leadAttributionsUtm('campaign')),
        caseSelect('afChannel', customerUtm('afChannel'), leadAttributionsUtm('afChannel')),
        caseSelect('afAdsetId', customerUtm('afAdsetId'), leadAttributionsUtm('afAdsetId')),
        caseSelect('mediaSource', customerUtm('mediaSource'), leadAttributionsUtm('mediaSource')),
        caseSelect('campaignType', customerUtm('campaignType'), leadAttributionsUtm('campaignType')),
        caseSelect('advertisingId', customerUtm('advertisingId'), leadAttributionsUtm('advertisingId')),
        Database.raw(
          `(CASE WHEN ${createdAtColumn} < '${LEAD_ATTRIBUTION_CUTOFF}'::timestamptz THEN ${customerUtm(
            'isRetargeting',
          )} ELSE ${leadAttributionsUtm('isRetargeting')} END)::boolean AS "isRetargeting"`,
        ),
      ];
    };

    const runSbm = !lender || lender === LenderEnum.SBM;
    const runDcb = !lender || lender === LenderEnum.DCB_NOVIO;
    const runYesBank = (!lender || lender === LenderEnum.YES_NOVIO) && !isLastPaymentDateFilter;
    const runIob = !lender || lender === LenderEnum.IOB_NOVIO;

    // --- SBM ---------------------------------------------------------------

    const buildSbmBaseQuery = (): ReturnType<typeof Customer.query> =>
      Customer.query({ connection: 'pg_read' })
        .innerJoin(SbmCustomerDetail.table, Customer.queryColumn('id'), SbmCustomerDetail.queryColumn('customerId'))
        .leftJoin(Mobile.table, Customer.queryColumn('id'), Mobile.queryColumn('customerId'))
        .if(!isLastPaymentDateFilter, (q) => {
          q.leftJoin(
            SbmCustomerOnboardingSummary.table,
            Customer.queryColumn('id'),
            SbmCustomerOnboardingSummary.queryColumn('customerId'),
          );
        })
        .if(isLastPaymentDateFilter, (q) => {
          q.innerJoin(
            SbmCustomerOnboardingSummary.table,
            Customer.queryColumn('id'),
            SbmCustomerOnboardingSummary.queryColumn('customerId'),
          ).whereNotNull(SbmCustomerOnboardingSummary.queryColumn('lastFdPaymentDate'));
        })
        .whereNotNull(SbmCustomerDetail.queryColumn('credilioLeadId'))
        .whereBetween(
          getDateColumn(
            SbmCustomerDetail.table,
            Database.raw(`json_text_to_timestamptz(${SbmCustomerDetail.queryColumn('meta')}->>'leadDate')`),
            SbmCustomerOnboardingSummary.table,
          ),
          [fromDate, toDate],
        )
        .if(!!customerCode, (q) => q.where(Customer.queryColumn('code'), customerCode as string))
        .if(!!customerMobileNumber, (q) => q.where(Mobile.queryColumn('mobile'), customerMobileNumber as number));

    const buildSbmSelects = (): ReturnType<typeof Database.raw>[] => [
      Database.raw(`${SbmCustomerDetail.queryColumn('credilioLeadId')} AS "leadId"`),
      Database.raw(`json_text_to_timestamptz(${SbmCustomerDetail.queryColumn('meta')}->>'leadDate') AS "leadDate"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('meta')}->>'advisorCode' AS "advisorCode"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('meta')}->>'assignedAdvisor' AS "assignedAdvisor"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('meta')}->>'organizationCode' AS "organizationCode"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('meta')}->>'organizationName' AS "organizationName"`),
      Database.raw(
        `${SbmCustomerDetail.queryColumn(
          'meta',
        )}->>'currentRelationshipManagerName' AS "currentRelationshipManagerName"`,
      ),
      Database.raw(
        `${SbmCustomerDetail.queryColumn('meta')}->>'regionalSalesManagerName' AS "regionalSalesManagerName"`,
      ),
      Database.raw(`${SbmCustomerDetail.queryColumn('meta')}->>'channelName' AS "channelName"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('status')} AS "displayStatus"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('status')} AS "techStatus"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('subStatus')} AS "currentSubStatus"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('meta')}->>'submitDate' AS "submitDate"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('cardIssuedDate')} AS "cardIssuedDate"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('source')} AS "applicationType"`),
      ...attributionCaseSelects(
        SbmCustomerDetail.table,
        SbmCustomerDetail.queryColumn('createdAt'),
        SbmCustomerDetail.queryColumn('gclId'),
      ),
      Database.raw(`${SbmCustomerDetail.queryColumn('source')} AS "source"`),
      Database.raw(`${Customer.queryColumn('code')} AS "customerCode"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('creditCardThreshold')}::text AS "fdAmount"`),
      Database.raw(`${SbmCustomerDetail.queryColumn('createdAt')} AS "sortDate"`),
      Database.raw(`'SBM' AS "lender"`),
      Database.raw(`${SbmCustomerOnboardingSummary.queryColumn('lastFdPaymentDate')} AS "lastPaymentDate"`),
      Database.raw(`NULL::text AS "vkycUrl"`),
    ];

    // --- DCB ---------------------------------------------------------------

    const buildDcbBaseQuery = (): ReturnType<typeof Customer.query> =>
      Customer.query({ connection: 'pg_read' })
        .innerJoin(DcbCustomerDetail.table, Customer.queryColumn('id'), DcbCustomerDetail.queryColumn('customerId'))
        .leftJoin(Mobile.table, Customer.queryColumn('id'), Mobile.queryColumn('customerId'))
        .if(!isLastPaymentDateFilter, (q) => {
          q.leftJoin(
            DcbCustomerOnboardingSummary.table,
            Customer.queryColumn('id'),
            DcbCustomerOnboardingSummary.queryColumn('customerId'),
          );
        })
        .if(isLastPaymentDateFilter, (q) => {
          q.innerJoin(
            DcbCustomerOnboardingSummary.table,
            Customer.queryColumn('id'),
            DcbCustomerOnboardingSummary.queryColumn('customerId'),
          ).whereNotNull(DcbCustomerOnboardingSummary.queryColumn('lastFdPaymentDate'));
        })
        .whereNotNull(DcbCustomerDetail.queryColumn('credilioLeadId'))
        .whereBetween(
          getDateColumn(
            DcbCustomerDetail.table,
            Database.raw(`json_text_to_timestamptz(${DcbCustomerDetail.queryColumn('meta')}->>'leadDate')`),
            DcbCustomerOnboardingSummary.table,
          ),
          [fromDate, toDate],
        )
        .if(!!customerCode, (q) => q.where(Customer.queryColumn('code'), customerCode as string))
        .if(!!customerMobileNumber, (q) => q.where(Mobile.queryColumn('mobile'), customerMobileNumber as number));

    const buildDcbSelects = (): ReturnType<typeof Database.raw>[] => [
      Database.raw(`${DcbCustomerDetail.queryColumn('credilioLeadId')} AS "leadId"`),
      Database.raw(`json_text_to_timestamptz(${DcbCustomerDetail.queryColumn('meta')}->>'leadDate') AS "leadDate"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('meta')}->>'advisorCode' AS "advisorCode"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('meta')}->>'assignedAdvisor' AS "assignedAdvisor"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('meta')}->>'organizationCode' AS "organizationCode"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('meta')}->>'organizationName' AS "organizationName"`),
      Database.raw(
        `${DcbCustomerDetail.queryColumn(
          'meta',
        )}->>'currentRelationshipManagerName' AS "currentRelationshipManagerName"`,
      ),
      Database.raw(
        `${DcbCustomerDetail.queryColumn('meta')}->>'regionalSalesManagerName' AS "regionalSalesManagerName"`,
      ),
      Database.raw(`${DcbCustomerDetail.queryColumn('meta')}->>'channelName' AS "channelName"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('status')} AS "displayStatus"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('status')} AS "techStatus"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('subStatus')} AS "currentSubStatus"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('meta')}->>'submitDate' AS "submitDate"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('cardIssuedDate')} AS "cardIssuedDate"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('source')} AS "applicationType"`),
      ...attributionCaseSelects(
        DcbCustomerDetail.table,
        DcbCustomerDetail.queryColumn('createdAt'),
        `${Customer.table}.meta->'utm'->>'gclId'`,
      ),
      Database.raw(`${DcbCustomerDetail.queryColumn('source')} AS "source"`),
      Database.raw(`${Customer.queryColumn('code')} AS "customerCode"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('creditCardThreshold')}::text AS "fdAmount"`),
      Database.raw(`${DcbCustomerDetail.queryColumn('createdAt')} AS "sortDate"`),
      Database.raw(`'DCB_NOVIO' AS "lender"`),
      Database.raw(`${DcbCustomerOnboardingSummary.queryColumn('lastFdPaymentDate')} AS "lastPaymentDate"`),
      Database.raw(`NULL::text AS "vkycUrl"`),
    ];

    // --- YES Bank ------------------------------------------------------------

    const buildYesBankBaseQuery = (): ReturnType<typeof Customer.query> =>
      Customer.query({ connection: 'pg_read' })
        .innerJoin(
          YesBankCustomerDetail.table,
          Customer.queryColumn('id'),
          YesBankCustomerDetail.queryColumn('customerId'),
        )
        .leftJoin(Mobile.table, Customer.queryColumn('id'), Mobile.queryColumn('customerId'))
        .whereNotNull(YesBankCustomerDetail.queryColumn('credilioLeadId'))
        .whereBetween(
          getDateColumn(
            YesBankCustomerDetail.table,
            Database.raw(`json_text_to_timestamptz(${YesBankCustomerDetail.queryColumn('meta')}->>'leadDate')`),
          ),
          [fromDate, toDate],
        )
        .if(!!customerCode, (q) => q.where(Customer.queryColumn('code'), customerCode as string))
        .if(!!customerMobileNumber, (q) => q.where(Mobile.queryColumn('mobile'), customerMobileNumber as number));

    const buildYesBankSelects = (): ReturnType<typeof Database.raw>[] => [
      Database.raw(`${YesBankCustomerDetail.queryColumn('credilioLeadId')} AS "leadId"`),
      Database.raw(`json_text_to_timestamptz(${YesBankCustomerDetail.queryColumn('meta')}->>'leadDate') AS "leadDate"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'advisorCode' AS "advisorCode"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'assignedAdvisor' AS "assignedAdvisor"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'organizationCode' AS "organizationCode"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'organizationName' AS "organizationName"`),
      Database.raw(
        `${YesBankCustomerDetail.queryColumn(
          'meta',
        )}->>'currentRelationshipManagerName' AS "currentRelationshipManagerName"`,
      ),
      Database.raw(
        `${YesBankCustomerDetail.queryColumn('meta')}->>'regionalSalesManagerName' AS "regionalSalesManagerName"`,
      ),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'channelName' AS "channelName"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('status')} AS "displayStatus"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('status')} AS "techStatus"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('subStatus')} AS "currentSubStatus"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'submitDate' AS "submitDate"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('cardIssuedDate')} AS "cardIssuedDate"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'applicationType' AS "applicationType"`),
      ...attributionCaseSelects(
        YesBankCustomerDetail.table,
        YesBankCustomerDetail.queryColumn('createdAt'),
        YesBankCustomerDetail.queryColumn('gclId'),
      ),
      Database.raw(`${YesBankCustomerDetail.queryColumn('source')} AS "source"`),
      Database.raw(`${Customer.queryColumn('code')} AS "customerCode"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('meta')}->>'fdAmount' AS "fdAmount"`),
      Database.raw(`${YesBankCustomerDetail.queryColumn('createdAt')} AS "sortDate"`),
      Database.raw(`'YES_NOVIO' AS "lender"`),
      Database.raw(`NULL::timestamptz AS "lastPaymentDate"`),
      Database.raw(`NULL::text AS "vkycUrl"`),
    ];

    // --- IOB -----------------------------------------------------------------
    // Joins Customer directly (like the other three lenders) instead of doing a
    // separate customer-code lookup query before building the detail query.

    const buildIobBaseQuery = (): ReturnType<typeof Customer.query> => {
      const query = Customer.query({ connection: 'pg_read' })
        .innerJoin(
          IobCustomerDetailsNovio.table,
          Customer.queryColumn('id'),
          IobCustomerDetailsNovio.queryColumn('customerId'),
        )
        .whereNotNull(IobCustomerDetailsNovio.queryColumn('credilioLeadId'));

      if (isCardIssuedDateFilter) {
        query.whereBetween(IobCustomerDetailsNovio.queryColumn('cardIssuedDate'), [fromDate, toDate]);
      } else if (isLastPaymentDateFilter) {
        query.whereRaw(
          `COALESCE(${IobCustomerDetailsNovio.queryColumn(
            'fdPaymentSuccessAt',
          )}, (${IobCustomerDetailsNovio.queryColumn('meta')}->>'lastFdPaymentSuccessAt')::timestamp) BETWEEN ? AND ?`,
          [fromDate, toDate],
        );
      } else {
        query.whereBetween(
          Database.raw(`json_text_to_timestamptz(${IobCustomerDetailsNovio.queryColumn('meta')}->>'leadDate')`),
          [fromDate, toDate],
        );
      }

      return query
        .if(!!customerCode, (q) => q.where(Customer.queryColumn('code'), customerCode as string))
        .if(!!customerMobileNumber, (q) =>
          q.where(IobCustomerDetailsNovio.queryColumn('mobile'), customerMobileNumber as number),
        );
    };

    const buildIobSelects = (): ReturnType<typeof Database.raw>[] => [
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('credilioLeadId')} AS "leadId"`),
      Database.raw(
        `json_text_to_timestamptz(${IobCustomerDetailsNovio.queryColumn('meta')}->>'leadDate') AS "leadDate"`,
      ),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('meta')}->>'advisorCode' AS "advisorCode"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('meta')}->>'assignedAdvisor' AS "assignedAdvisor"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('meta')}->>'organizationCode' AS "organizationCode"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('meta')}->>'organizationName' AS "organizationName"`),
      Database.raw(
        `${IobCustomerDetailsNovio.queryColumn(
          'meta',
        )}->>'currentRelationshipManagerName' AS "currentRelationshipManagerName"`,
      ),
      Database.raw(
        `${IobCustomerDetailsNovio.queryColumn('meta')}->>'regionalSalesManagerName' AS "regionalSalesManagerName"`,
      ),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('meta')}->>'channelName' AS "channelName"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('status')} AS "displayStatus"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('status')} AS "techStatus"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('subStatus')} AS "currentSubStatus"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('meta')}->>'submitDate' AS "submitDate"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('cardIssuedDate')} AS "cardIssuedDate"`),
      Database.raw(`${Customer.queryColumn('meta')}->>'sourceType' AS "applicationType"`),
      ...attributionCaseSelects(
        IobCustomerDetailsNovio.table,
        IobCustomerDetailsNovio.queryColumn('createdAt'),
        `${Customer.table}.meta->'utm'->>'gclId'`,
      ),
      Database.raw(`${Customer.queryColumn('meta')}->>'sourceType' AS "source"`),
      Database.raw(`${Customer.queryColumn('code')} AS "customerCode"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('fdAmount')}::text AS "fdAmount"`),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('createdAt')} AS "sortDate"`),
      Database.raw(`'IOB_NOVIO' AS "lender"`),
      Database.raw(
        `COALESCE(${IobCustomerDetailsNovio.queryColumn('fdPaymentSuccessAt')}, (${IobCustomerDetailsNovio.queryColumn(
          'meta',
        )}->>'lastFdPaymentSuccessAt')::timestamp) AS "lastPaymentDate"`,
      ),
      Database.raw(`${IobCustomerDetailsNovio.queryColumn('meta')}->>'vkycUrl' AS "vkycUrl"`),
    ];

    type ActiveLenderQuery = {
      buildBaseQuery: () => ReturnType<typeof Customer.query>;
      buildSelects: () => ReturnType<typeof Database.raw>[];
    };

    const activeLenders: ActiveLenderQuery[] = [];
    if (runSbm) {
      activeLenders.push({ buildBaseQuery: buildSbmBaseQuery, buildSelects: buildSbmSelects });
    }
    if (runDcb) {
      activeLenders.push({ buildBaseQuery: buildDcbBaseQuery, buildSelects: buildDcbSelects });
    }
    if (runYesBank) {
      activeLenders.push({ buildBaseQuery: buildYesBankBaseQuery, buildSelects: buildYesBankSelects });
    }
    if (runIob) {
      activeLenders.push({ buildBaseQuery: buildIobBaseQuery, buildSelects: buildIobSelects });
    }

    if (options.countOnly) {
      if (activeLenders.length === 0) {
        return [{ count: 0 }];
      }

      const counts = await Promise.all(
        activeLenders.map((activeLender) => activeLender.buildBaseQuery().count('* as count').pojo<CountType>()),
      );
      const totalCount = counts.reduce((sum, rows) => sum + Number(rows[0]?.count ?? 0), 0);

      return [{ count: totalCount }];
    }

    if (activeLenders.length === 0) {
      return [];
    }

    // Single lender (the common case): exactly one query against that lender's
    // own lead detail table, with sorting and pagination pushed into SQL.
    if (activeLenders.length === 1) {
      const [onlyLender] = activeLenders;
      const query = onlyLender.buildBaseQuery().select(onlyLender.buildSelects()).orderBy('sortDate', 'desc');

      if (options.offset !== undefined && options.limit) {
        query.limit(options.limit).offset(options.offset);
      }

      return query.pojo<CustomerLeadReportResponseDataType>();
    }

    // No lender filter: combine every active lender's query into a single
    // UNION ALL statement, with sorting/pagination applied once on the combined result.
    const [firstLender, ...remainingLenders] = activeLenders;
    const unionedQuery = firstLender
      .buildBaseQuery()
      .select(firstLender.buildSelects())
      .unionAll(
        remainingLenders.map((activeLender) => activeLender.buildBaseQuery().select(activeLender.buildSelects())),
        true,
      );

    const combinedQuery = Database.connection('pg_read')
      .from(unionedQuery.as('leads'))
      .select('*')
      .orderBy('sortDate', 'desc');

    if (options.offset !== undefined && options.limit) {
      combinedQuery.limit(options.limit).offset(options.offset);
    }

    const rows = await combinedQuery;
    return rows as unknown as CustomerLeadReportResponseDataType[];
  }
}

export default new AdminReportDownloadQueue();
