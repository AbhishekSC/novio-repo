export enum OliveUpiWebhookLogTransactionTypeEnum {
  PAYMENT = 'PAY',
  COLLECT = 'COLLECT',
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  REVOKE = 'REVOKE',
  PAUSE = 'PAUSE',
  UNPAUSE = 'UNPAUSE',
}

export enum OliveUpiWebhookLogApiTypeEnum {
  REQ_TXN_CONFIRMATION = 'reqtxnconfirmation',
  RESP_PAY = 'resppay',
  REQ_AUTH_MANDATE = 'reqauthmandate',
  REQ_MANDATE_CONFIRMATION = 'reqmandateconfirmation',
  RESP_MANDATE = 'respmandate',
  RESP_COMPLAINT = 'respcomplaint',
  REQ_AUTH_MANDATE_CUSTOMER = 'reqauthvalcust',
  REQ_AUTH_DETAILS = 'reqauthdetails',
}

export enum OliveUpiWebhookLogStatusEnum {
  SUCCESS = 'SUCCESS',
  FAILURE = 'FAILURE',
  PENDING = 'PENDING',
}

export enum OliveUpiTransactionSubTypeEnum {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export enum OliveUpiUrlEnum {
  COLLECT = 'COLLECT',
  PAYMENT_CONFIRMATION = 'PAYMENT_CONFIRMATION',
  RESPONSE_MANDATE = 'RESPONSE_MANDATE',
  MANDATE_CONFIRMATION = 'MANDATE_CONFIRMATION',
  APPROVE_MANDATE = 'APPROVE_MANDATE',
  RESPONSE_COMPLAIN = 'RESPONSE_COMPLAIN',
  PRE_DEBIT_MANDATE = 'PRE_DEBIT_MANDATE',
  PROFILE_VPA = 'PROFILE_VPA',
}

export enum OliveUpiUrlTypeEnum {
  PARTNER_BANK_ONBOARDED = 'partnerbankonboarded',
  PROFILE_VPA = 'profilevpa',
  COLLECT = 'collect',
  PAYMENT_CONFIRMATION = 'paymentconfirmation',
  RESPONSE_MANDATE = 'responsemandate',
  MANDATE_CONFIRMATION = 'mandateconfirmation',
  APPROVE_MANDATE = 'approvemandate',
  RESPONSE_COMPLAINT = 'responsecomplaint',
  REQ_AUTH_VAL_CUST = 'reqauthvalcust',
}

export enum OliveUserTransactionType {
  P2P = 'P2P',
  P2M = 'P2M',
  CO_BRAND_P2M = 'CO_BRAND_P2M',
}

export enum OliveUpiApiFeatureEnum {
  // Payment events
  DEBIT_PAYMENT = 'DEBIT_PAYMENT',
  CREDIT_PAYMENT = 'CREDIT_PAYMENT',
  COLLECT_REQUEST = 'COLLECT_REQUEST',
  COLLECT_PAYMENT = 'COLLECT_PAYMENT',
  // Mandate events
  MANDATE_CREATED = 'MANDATE_CREATED',
  MANDATE_UPDATED = 'MANDATE_UPDATED',
  MANDATE_REVOKED = 'MANDATE_REVOKED',
  MANDATE_PAUSED = 'MANDATE_PAUSED',
  MANDATE_UNPAUSED = 'MANDATE_UNPAUSED',
  MANDATE_EXECUTED = 'MANDATE_EXECUTED',
  MANDATE_PRE_DEBIT = 'MANDATE_PRE_DEBIT',
  // Complaint events
  COMPLAINT_RAISED = 'COMPLAINT_RAISED',
  COMPLAINT_RESOLVED = 'COMPLAINT_RESOLVED',
  // Account events
  ACCOUNT_LINKED = 'ACCOUNT_LINKED',
  VPA_UPDATED = 'VPA_UPDATED',
  DEFAULT = 'DEFAULT',
}

export enum OliveUpiApiSubFeatureEnum {
  PARTNER_ONBOARDING = 'PARTNER_ONBOARDING',
  VPA_PROFILE = 'VPA_PROFILE',
  PAYMENTS = 'PAYMENTS',
  UPI_LITE = 'UPI_LITE',
  COLLECT = 'COLLECT',
  MANDATES = 'MANDATES',
  DISPUTES = 'DISPUTES',
  DEFAULT = 'DEFAULT',
}

export enum UpiWebhookEventQueueEventEnum {
  UPI_API_PAYMENT = 'upi_api_payment',
  UPI_API_PAYMENT_RECEIVED = 'upi_api_payment_received',
  UPI_API_ACCOUNT_LINKED = 'upi_api_account_linked',
  UPI_API_COLLECT = 'upi_api_collect',
  UPI_API_LITE_ACTION = 'upi_api_lite_action',
}

export enum UpiStatusEnum {
  REGISTERED = 'REGISTERED',
  ACTIVATED = 'ACTIVATED',
  ENABLED = 'ENABLED',
  BLOCKED = 'BLOCKED',
}

export enum NovioCardUpiStatusEnum {
  ADDED = 'ADDED',
  TRANSACTED = 'TRANSACTED',
}

export enum CustomerUpiAccountTypeEnum {
  BANK_ACCOUNT = 'BANK_ACCOUNT',
  CREDIT = 'CREDIT',
}
