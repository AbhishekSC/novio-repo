import { EventsList } from '@ioc:Adonis/Core/Event';
import { SmsTypeEnum } from 'App/Models/SmsLog';
import AdminReportDownloadQueue from 'App/Queues/AdminReportDownloadQueue';
import LenderMisBatchUpdateQueue from 'App/Queues/LenderMisBatchUpdateQueue';
import SbmWelcomeOfferBatchUpdateQueue from 'App/Queues/SbmWelcomeOfferBatchUpdateQueue';
import PromotionalCoinQueue from 'App/Queues/PromotionalCoinQueue';
import SmsQueue, { SmsQueueOptions } from 'App/Queues/SmsQueue';
import { SmsTemplateEnum } from 'Contracts/enums/SmsTemplateEnum';
import ReferEarnRewardQueue from 'App/Queues/ReferEarnRewardQueue';
import SbmUserRetentionBatchUpdateQueue from 'App/Queues/SbmUserRetentionBatchUpdateQueue';
import SpendVoucherCodesQueue from 'App/Queues/SpendVoucherCodesQueue';
import CustomerSpendVouchersQueue from 'App/Queues/CustomerSpendVouchersQueue';

export default class AdminListener {
  public async handleGenerateCustomerOnboardingReport(
    options: EventsList['generate:customer-onboarding-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCreditScoreReport(options: EventsList['generate:credit-score-report']): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCreditCardsReport(options: EventsList['generate:credit-cards-report']): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCustomerListingReport(
    options: EventsList['generate:customer-listing-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateValuePackReport(options: EventsList['generate:value-pack-report']): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCustomerValuePackReport(
    options: EventsList['generate:customer-value-pack-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCustomerRewardReport(
    options: EventsList['generate:customer-reward-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleAdminLogin(options: EventsList['admin:login']): Promise<void> {
    const smsNotificationOptions: SmsQueueOptions = {
      template: SmsTemplateEnum.CUSTOMER_ADMIN_LOGIN,
      mobile: options.mobile,
      params: { otp: options.otp },
      type: SmsTypeEnum.OTP,
    };
    await SmsQueue.send(smsNotificationOptions);
  }

  public async handleLenderMisBatchUpload(options: EventsList['upload:lender-mis-batch-upload']): Promise<void> {
    await LenderMisBatchUpdateQueue.send(options);
  }

  public async handleSbmWelcomeOfferBatchUpload(options: EventsList['upload:sbm-welcome-offer']): Promise<void> {
    await SbmWelcomeOfferBatchUpdateQueue.send(options);
  }

  public async handleGenerateSbmCustomerWelcomeOfferReport(
    options: EventsList['generate:sbm-welcome-offer-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateSpenseCallbackReport(
    options: EventsList['generate:spense-callback-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateDcbSpenseCallbackReport(
    options: EventsList['generate:dcb-spense-callback-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCustomerSbmSummaryReport(
    options: EventsList['generate:customer-sbm-summary-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCustomerSbmTransactionLedgerReport(
    options: EventsList['generate:customer-sbm-transaction-ledger-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handlePromotionalCoinsUpload(options: EventsList['upload:promotional-coins']): Promise<void> {
    await PromotionalCoinQueue.send(options);
  }

  public async handleSpendVoucherCodesUpload(options: EventsList['upload:spend-voucher-codes']): Promise<void> {
    await SpendVoucherCodesQueue.send(options);
  }

  public async handleCustomerSpendVouchersUpload(options: EventsList['upload:customer-spend-vouchers']): Promise<void> {
    await CustomerSpendVouchersQueue.send(options);
  }

  public async handleReferEarnRewardUpload(options: EventsList['upload:refer-earn-reward']): Promise<void> {
    await ReferEarnRewardQueue.send(options);
  }

  public async handleGenerateCustomerDcbSummaryReport(
    options: EventsList['generate:customer-dcb-summary-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateCustomerDcbTransactionLedgerReport(
    options: EventsList['generate:customer-dcb-transaction-ledger-report'],
  ): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateLeadReport(options: EventsList['generate:lead-report']): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateReferEarnReport(options: EventsList['generate:refer-earn-report']): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleGenerateOnArrivalReport(options: EventsList['generate:onarrival-report']): Promise<void> {
    await AdminReportDownloadQueue.send(options);
  }

  public async handleSbmUserRetentionBatchUpload(options: EventsList['upload:sbm-user-retention']): Promise<void> {
    await SbmUserRetentionBatchUpdateQueue.send(options);
  }
}
