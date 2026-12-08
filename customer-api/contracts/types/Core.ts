export type CountType = {
  count: number;
};

export type SuccessType = {
  success: boolean;
};

export type StatusType = {
  status: boolean;
};

export type AttributeAccessType = {
  hasAccess: boolean;
  canViewList: boolean;
  operations: {
    create: boolean;
    read: boolean;
    update: boolean;
    delete: boolean;
  };
};

export type ReportsAccessControlType = AttributeAccessType & {
  onboarding: boolean;
  creditCards: boolean;
  customerListing: boolean;
  creditScore: boolean;
  valuePack: boolean;
  customerValuePack: boolean;
  sbmWelcomeOffers: boolean;
  spenseCallback: boolean;
  dcbSpenseCallback: boolean;
  customerSbmSummary: boolean;
  customerSbmTransactionLedger: boolean;
  customerReward: boolean;
  customerDcbSummary: boolean;
  customerDcbTransactionLedger: boolean;
  customerLeadReport: boolean;
  referEarnReport: boolean;
};

export type CustomerAccessControlType = AttributeAccessType & {
  canSearch: boolean;
  canFilterSearch: boolean;
  canListRegisteredCustomer: boolean;
  canListRegistrationCustomer: boolean;
  profile: {
    hasAccess: boolean;
    hasAccessToCredilioHistory: boolean;
    canUnmask: {
      mobile: boolean;
      bureauScore: boolean;
      pan: boolean;
      dateOfBirth: boolean;
      email: boolean;
      sbmEmail: boolean;
      dcbEmail: boolean;
    };
  };
  customerSbmSummary: {
    hasAccess: boolean;
    canUnmask: {
      creditLimit: boolean;
      maritalStatus: boolean;
      gender: boolean;
      age: boolean;
      permanentAddress: boolean;
      presentAddress: boolean;
      totalTransactionAmount: boolean;
      atmTransactionAmount: boolean;
      onlineTransactionAmount: boolean;
      domesticAtmEnabled: boolean;
      domesticPosEnabled: boolean;
      domesticOnlineEnabled: boolean;
      domesticContactlessEnabled: boolean;
      internationalAtmEnabled: boolean;
      internationalPosEnabled: boolean;
      internationalOnlineEnabled: boolean;
      internationalContactlessEnabled: boolean;
    };
  };
  bureau: {
    hasAccess: boolean;
    canViewSummary: boolean;
  };
  timeline: {
    hasAccess: boolean;
    comments: AttributeAccessType;
  };
  customerDcbSummary: {
    hasAccess: boolean;
    canUnmask: {
      creditLimit: boolean;
      maritalStatus: boolean;
      gender: boolean;
      age: boolean;
      permanentAddress: boolean;
      presentAddress: boolean;
      totalTransactionAmount: boolean;
      atmTransactionAmount: boolean;
      onlineTransactionAmount: boolean;
      domesticAtmEnabled: boolean;
      domesticPosEnabled: boolean;
      domesticOnlineEnabled: boolean;
      domesticContactlessEnabled: boolean;
      internationalAtmEnabled: boolean;
      internationalPosEnabled: boolean;
      internationalOnlineEnabled: boolean;
      internationalContactlessEnabled: boolean;
    };
  };
};

export type AccessControlObjectType = {
  creditCard: AttributeAccessType;
  personalLoan: AttributeAccessType;
  report: ReportsAccessControlType;
  valuePacks: AttributeAccessType;
  customer: CustomerAccessControlType;
  misUpload: AttributeAccessType;
  sbmWelcomeOfferUpload: AttributeAccessType;
  sbmUserRetentionUpload: AttributeAccessType;
  promotional_coin: AttributeAccessType;
  refer_earn_payout_upload: AttributeAccessType;
  spend_voucher_upload: AttributeAccessType;
  spend_voucher_code: AttributeAccessType;
  spend_voucher_qualification: AttributeAccessType;
};
