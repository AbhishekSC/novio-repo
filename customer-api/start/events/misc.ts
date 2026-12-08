import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Event from '@ioc:Adonis/Core/Event';
import NovioLogger from 'App/Libraries/NovioLogger';
import { CreateReportType } from 'App/Services/AdminReportService';
import { DealsCacheEventPayload } from 'App/Services/DealsService';
import { ExternalPartnerApiQueuePayload } from 'App/Queues/ExternalPartnerApiQueue';

export type MisBatchUpdateEventOptions = {
  batchId: number;
  documentId: number;
  adminId: number;
};

export type PromotionalCoinsEventOptions = {
  documentId: number;
  adminId: number;
};

export type SpendVoucherCodesEventOptions = {
  adminId: number;
  documentId: number;
};

export type ReferEarnRewardEventOptions = {
  documentId: number;
  adminId: number;
};

type LogEventOptions = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error: any;
  ctx: HttpContextContract;
};

type LogObjectEventOptions = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error: any;
  context?: string;
  message: string;
};

export type BatchUpdateEventOptions = {
  documentId: number;
  adminId: number;
};

type DeviceSecurityEmailAlertOptions = {
  deviceSecurityValidationDetailId: number;
};

// declaring interface for event
declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    log: LogEventOptions;
    'log-object': LogObjectEventOptions;
    'log-metric': Record<string, unknown>;
    'generate:customer-onboarding-report': CreateReportType;
    'generate:credit-score-report': CreateReportType;
    'generate:credit-cards-report': CreateReportType;
    'generate:customer-listing-report': CreateReportType;
    'generate:value-pack-report': CreateReportType;
    'generate:customer-value-pack-report': CreateReportType;
    'generate:customer-reward-report': CreateReportType;
    'cache:mtuzo-deals': DealsCacheEventPayload;
    'external-partner:api-log': ExternalPartnerApiQueuePayload;
    'upload:lender-mis-batch-upload': MisBatchUpdateEventOptions;
    'upload:sbm-welcome-offer': BatchUpdateEventOptions;
    'generate:sbm-welcome-offer-report': CreateReportType;
    'generate:spense-callback-report': CreateReportType;
    'generate:dcb-spense-callback-report': CreateReportType;
    'generate:customer-sbm-summary-report': CreateReportType;
    'generate:customer-sbm-transaction-ledger-report': CreateReportType;
    'upload:promotional-coins': PromotionalCoinsEventOptions;
    'upload:refer-earn-reward': ReferEarnRewardEventOptions;
    'upload:spend-voucher-codes': SpendVoucherCodesEventOptions;
    'upload:customer-spend-vouchers': SpendVoucherCodesEventOptions;
    'trigger:device-security-email-alert': DeviceSecurityEmailAlertOptions;
    'generate:customer-dcb-summary-report': CreateReportType;
    'generate:customer-dcb-transaction-ledger-report': CreateReportType;
    'generate:lead-report': CreateReportType;
    'generate:refer-earn-report': CreateReportType;
    'generate:onarrival-report': CreateReportType;
    'upload:sbm-user-retention': BatchUpdateEventOptions;
  }
}

Event.onError(async (event, error) => {
  await NovioLogger.logObject(
    { error: JSON.stringify(error, Object.getOwnPropertyNames(error)), event, context: 'event-error' },
    'event-error',
  );
});

Event.on('log', 'LogListener.handle');
Event.on('log-object', 'LogListener.report');
Event.on('log-metric', 'LogListener.metric');

Event.on('generate:customer-onboarding-report', 'AdminListener.handleGenerateCustomerOnboardingReport');
Event.on('generate:credit-score-report', 'AdminListener.handleGenerateCreditScoreReport');
Event.on('generate:credit-cards-report', 'AdminListener.handleGenerateCreditCardsReport');
Event.on('generate:customer-listing-report', 'AdminListener.handleGenerateCustomerListingReport');
Event.on('generate:value-pack-report', 'AdminListener.handleGenerateValuePackReport');
Event.on('generate:customer-value-pack-report', 'AdminListener.handleGenerateCustomerValuePackReport');
Event.on('generate:customer-reward-report', 'AdminListener.handleGenerateCustomerRewardReport');
Event.on('cache:mtuzo-deals', 'MtuzoListner.handleCustomerWiseDealsCache');
Event.on('external-partner:api-log', 'ExternalPartnerApiListener.handleExternalPartnerApiLog');
Event.on('upload:lender-mis-batch-upload', 'AdminListener.handleLenderMisBatchUpload');
Event.on('upload:sbm-welcome-offer', 'AdminListener.handleSbmWelcomeOfferBatchUpload');
Event.on('generate:sbm-welcome-offer-report', 'AdminListener.handleGenerateSbmCustomerWelcomeOfferReport');
Event.on('generate:spense-callback-report', 'AdminListener.handleGenerateSpenseCallbackReport');
Event.on('generate:dcb-spense-callback-report', 'AdminListener.handleGenerateDcbSpenseCallbackReport');
Event.on('generate:customer-sbm-summary-report', 'AdminListener.handleGenerateCustomerSbmSummaryReport');
Event.on(
  'generate:customer-sbm-transaction-ledger-report',
  'AdminListener.handleGenerateCustomerSbmTransactionLedgerReport',
);
Event.on('upload:promotional-coins', 'AdminListener.handlePromotionalCoinsUpload');
Event.on('upload:refer-earn-reward', 'AdminListener.handleReferEarnRewardUpload');
Event.on('upload:spend-voucher-codes', 'AdminListener.handleSpendVoucherCodesUpload');
Event.on('upload:customer-spend-vouchers', 'AdminListener.handleCustomerSpendVouchersUpload');
Event.on('trigger:device-security-email-alert', 'DeviceSecurityListener.triggerDeviceSecurityEmailAlert');
Event.on('generate:customer-dcb-summary-report', 'AdminListener.handleGenerateCustomerDcbSummaryReport');
Event.on(
  'generate:customer-dcb-transaction-ledger-report',
  'AdminListener.handleGenerateCustomerDcbTransactionLedgerReport',
);
Event.on('generate:lead-report', 'AdminListener.handleGenerateLeadReport');
Event.on('generate:refer-earn-report', 'AdminListener.handleGenerateReferEarnReport');
Event.on('generate:onarrival-report', 'AdminListener.handleGenerateOnArrivalReport');
Event.on('upload:sbm-user-retention', 'AdminListener.handleSbmUserRetentionBatchUpload');
