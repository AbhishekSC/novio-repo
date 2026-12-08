export enum RazorpayOrderStatusEnum {
  CREATED = 'CREATED',
  PAID = 'PAID',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
}

export enum RazorpayPaymentStatusEnum {
  CREATED = 'CREATED',
  AUTHORIZED = 'AUTHORIZED',
  CAPTURED = 'CAPTURED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export enum RazorpayRefundStatusEnum {
  PENDING = 'PENDING',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED',
}

export enum RazorpayOrderRefundStatusEnum {
  INITIATED = 'INITIATED',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED',
}

export enum RazorpayMidSourceEnum {
  UPI_INTENT = 'UPI_INTENT',
  TPV_VERIFICATION = 'TPV_VERIFICATION',
}

export type RazorpayFailureDetailsType = {
  code: string;
  title: string;
  description: string;
  infoMessage: string | null;
  retryAmount?: number;
};

export enum RazorpayFailureReasonEnum {
  AMOUNT_LESS_THAN_MINIMUM_AMOUNT = 'amount_less_than_minimum_amount',
  BANK_ACCOUNT_INVALID = 'bank_account_invalid',
  BANK_ACCOUNT_VALIDATION_FAILED = 'bank_account_validation_failed',
  INCORRECT_PIN = 'incorrect_pin',
  INSUFFICIENT_FUNDS = 'insufficient_funds',
  INVALID_VPA = 'invalid_vpa',
  PAYMENT_METHOD_NOT_ENABLED = 'payment_method_not_enabled',
  PAYMENT_RISK_CHECK_FAILED = 'payment_risk_check_failed',
  TRANSACTION_ON_VPA_RESTRICTED = 'transaction_on_vpa_restricted',
  UPI_AUTOPAY_NOT_SUPPORTED_ON_PSP = 'upi_autopay_not_supported_on_psp',
  USER_NOT_REGISTERED_FOR_NETBANKING = 'user_not_registered_for_netbanking',
  AUTHENTICATION_FAILED = 'authentication_failed',
  CREDIT_NOT_PERMITTED = 'credit_not_permitted',
  FUNDS_BLOCKED_BY_MANDATE = 'funds_blocked_by_mandate',
  //Below reasons not from razorpay
  VPA_NAME_MISMATCH = 'vpa_name_mismatch',
  VPA_NOT_AVAILABLE = 'vpa_not_available',
  NOVIO_PAYMENT_TIMEOUT_EXCEEDED = 'novio_payment_timeout_exceeded',
  DEFAULT = 'default',
}

export const RazorpayFailureReasonMapping: Record<string, RazorpayFailureDetailsType> = {
  [RazorpayFailureReasonEnum.AMOUNT_LESS_THAN_MINIMUM_AMOUNT]: {
    code: 'INSUFFICIENT_FUNDS',
    title: 'Insufficient Funds',
    description: 'Your account balance is insufficient to complete this transaction.',
    infoMessage: 'Please add funds to your account and try again.',
    retryAmount: 2500,
  },
  [RazorpayFailureReasonEnum.BANK_ACCOUNT_INVALID]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.BANK_ACCOUNT_VALIDATION_FAILED]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.INCORRECT_PIN]: {
    code: 'INCORRECT_PIN',
    title: 'FD Payment Failed',
    description: 'You have entered wrong PIN. Try again by using correct PIN',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.INSUFFICIENT_FUNDS]: {
    code: 'INSUFFICIENT_FUNDS',
    title: 'Insufficient Funds',
    description: 'Your account balance is insufficient to complete this transaction.',
    infoMessage: 'Please add funds to your account and try again.',
    retryAmount: 2500,
  },
  [RazorpayFailureReasonEnum.INVALID_VPA]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.PAYMENT_METHOD_NOT_ENABLED]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.PAYMENT_RISK_CHECK_FAILED]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.TRANSACTION_ON_VPA_RESTRICTED]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.UPI_AUTOPAY_NOT_SUPPORTED_ON_PSP]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.USER_NOT_REGISTERED_FOR_NETBANKING]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.AUTHENTICATION_FAILED]: {
    code: 'INCORRECT_PIN',
    title: 'FD Payment Failed',
    description: 'You have entered wrong PIN. Try again by using correct PIN',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.CREDIT_NOT_PERMITTED]: {
    code: 'ACCOUNT_NOT_ALLOWED',
    title: 'FD Payment Failed',
    description: 'Payment not permitted from selected account. Try with paying from another account',
    infoMessage: null,
  },
  [RazorpayFailureReasonEnum.FUNDS_BLOCKED_BY_MANDATE]: {
    code: 'INSUFFICIENT_FUNDS',
    title: 'Insufficient Funds',
    description: 'Your account balance is insufficient to complete this transaction.',
    infoMessage: 'Please add funds to your account and try again.',
    retryAmount: 2500,
  },
  [RazorpayFailureReasonEnum.VPA_NAME_MISMATCH]: {
    code: 'NAME_MISMATCH',
    title: 'Payment being refunded',
    description: "You seem to have paid from another person's account. Money will be refunded within 24 hours.",
    infoMessage: 'Please try paying from your own account',
  },
  [RazorpayFailureReasonEnum.VPA_NOT_AVAILABLE]: {
    code: 'NAME_MISMATCH',
    title: 'Payment being refunded',
    description: "You seem to have paid from another person's account. Money will be refunded within 24 hours.",
    infoMessage: 'Please try paying from your own account',
  },
  [RazorpayFailureReasonEnum.DEFAULT]: {
    code: 'GENERIC_FAILURE',
    title: 'FD Payment Pending!',
    description: 'Transfer funds for Fixed Deposit & Get novio card issued',
    infoMessage: null,
  },
};
