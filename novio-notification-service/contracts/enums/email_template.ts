/**
 * Catalogue of email template names. Each maps to a row in
 * `tbl_email_templates` (name + isActive kill switch) and to a directory under
 * `resources/views/emails/<kebab-name>/` holding `subject.edge`, `html.edge`
 * (MJML) and an optional `text.edge`.
 *
 * Mirrors customer-api `contracts/enums/EmailTemplateEnum.ts`.
 */
export enum CustomerEmailTemplateEnum {
  DUMMY = 'DUMMY',
  SBM_MPIN_CHANGE_ATTEMPT = 'SBM_MPIN_CHANGE_ATTEMPT',
  DCB_MPIN_CHANGE_ATTEMPT = 'DCB_MPIN_CHANGE_ATTEMPT',
  IOB_MPIN_CHANGE_ATTEMPT = 'IOB_MPIN_CHANGE_ATTEMPT',
}

export enum ExternalPartnerApiEmailTemplateEnum {
  EXTERNAL_PARTNER_ERROR_LOG_REPORT = 'EXTERNAL_PARTNER_ERROR_LOG_REPORT',
}

export enum AdminEmailTemplateEnum {
  LENDER_MIS_BATCH_UPLOAD_REPORT = 'LENDER_MIS_BATCH_UPLOAD_REPORT',
  CUSTOMER_KPI_REPORT = 'CUSTOMER_KPI_REPORT',
  QUERY_REPORT = 'QUERY_REPORT',
  SBM_CALLBACK_REPORT = 'SBM_CALLBACK_REPORT',
  DCB_CALLBACK_REPORT = 'DCB_CALLBACK_REPORT',
  SBM_ONBOARDING_MONITOR = 'SBM_ONBOARDING_MONITOR',
  SBM_CARD_CLOSURE_WITHDRAWAL_FAILURE_REPORT = 'SBM_CARD_CLOSURE_WITHDRAWAL_FAILURE_REPORT',
  SBM_WELCOME_OFFER_ALERT = 'SBM_WELCOME_OFFER_ALERT',
  REWARDS_REDEMPTION_REPORT = 'REWARDS_REDEMPTION_REPORT',
  PAYMENT_CARD_ISSUED_REPORT = 'PAYMENT_CARD_ISSUED_REPORT',
  SYSTEM_REWARDS_LIMIT_REACHED = 'SYSTEM_REWARDS_LIMIT_REACHED',
  SPENSE_WEBHOOK_EVENT = 'SPENSE_WEBHOOK_EVENT',
  DEVICE_SECURITY_REPORT = 'DEVICE_SECURITY_REPORT',
  AIRPAY_CHARGEBACK_ALERT = 'AIRPAY_CHARGEBACK_ALERT',
  PAYU_CHARGEBACK_ALERT = 'PAYU_CHARGEBACK_ALERT',
  REFER_EARN_PAYOUT_REPORT = 'REFER_EARN_PAYOUT_REPORT',
  SPEND_VOUCHER_INVENTORY_ALERT = 'SPEND_VOUCHER_INVENTORY_ALERT',
}

export enum EmailReportTemplateEnum {
  REWARDS_HEALTH_CHECK_REPORT = 'REWARDS_HEALTH_CHECK_REPORT',
  DCB_EARN_REWARDS_PROCESSING_REPORT = 'DCB_EARN_REWARDS_PROCESSING_REPORT',
}

export const EmailTemplateEnum = {
  ...CustomerEmailTemplateEnum,
  ...ExternalPartnerApiEmailTemplateEnum,
  ...AdminEmailTemplateEnum,
  ...EmailReportTemplateEnum,
};

export type EmailTemplateEnum =
  CustomerEmailTemplateEnum | ExternalPartnerApiEmailTemplateEnum | AdminEmailTemplateEnum | EmailReportTemplateEnum;
