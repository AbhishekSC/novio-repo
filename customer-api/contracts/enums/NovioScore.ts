export enum NovioScorePlanTypeEnum {
  BASIC = 'BASIC',
  PORTFOLIO = 'PORTFOLIO',
  PREMIUM = 'PREMIUM',
  BASIC_5K = 'BASIC_5K',
  PORTFOLIO_5K = 'PORTFOLIO_5K',
  PORTFOLIO_5K_FREE = 'PORTFOLIO_5K_FREE',
  PORTFOLIO_10K_FREE = 'PORTFOLIO_10K_FREE',
  PORTFOLIO_25K_FREE = 'PORTFOLIO_25K_FREE',
}

export enum NovioScorePlanStatusEnum {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  REFUND_INITIATED = 'REFUND_INITIATED',
  REFUNDED = 'REFUNDED',
  IN_PROGRESS = 'IN_PROGRESS',
  FAILED = 'FAILED',
}

export enum NovioScoreTransactionHistoryStatusEnum {
  SUCCESS = 'SUCCESS',
  REFUND = 'REFUND',
  IN_PROGRESS = 'IN_PROGRESS',
  FAILED = 'FAILED',
}

export enum NovioScorePlanPurchaseFailedRemark {
  PAYMENT_NOT_COMPLETED = 'Plan purchase payment not completed',
  PAYMENT_FAILED = 'Plan purchase payment failed',
  PAYMENT_CANCELLED = 'Airpay webhook not received for plan purchase or unknown payment status received',
}

export enum NovioScoreDriverEnum {
  PAYMENT_HISTORY = 'PAYMENT_HISTORY',
  CREDIT_USAGE = 'CREDIT_USAGE',
  CREDIT_MIX = 'CREDIT_MIX',
  CREDIT_AGE = 'CREDIT_AGE',
  CREDIT_ENQUIRIES = 'CREDIT_ENQUIRIES',
}

export enum NovioScoreImprovementAreasEnum {
  ADVERSE_REMARK = 'ADVERSE_REMARK',
  OVERDUE = 'OVERDUE',
  LATE_PAYMENT = 'LATE_PAYMENT',
  CREDIT_USAGE = 'CREDIT_USAGE',
  CREDIT_ENQUIRIES = 'CREDIT_ENQUIRIES',
}

export enum NovioScoreDriverRemarkEnum {
  EXCELLENT = 'EXCELLENT',
  GOOD = 'GOOD',
  FAIR = 'FAIR',
  NEEDS_HELP = 'NEEDS_HELP',
}

export enum FdUserScenario {
  NO_FD_USER = 'no_fd_user',
  FD_AMOUNT_BELOW_5000 = 'fd_amount_below_5000',
  FD_AMOUNT_5000_OR_ABOVE = 'fd_amount_5000_or_above',
}
