import AdminReportDownloadLog from 'App/Models/AdminReportDownloadLog';
import { AdminReportEnum } from 'Contracts/enums/AdminReport';
import { DateTime } from 'luxon';
import { BureauRatingEnum } from 'Contracts/enums/Bureau';
import { PaymentTransactionStatusEnum } from 'Contracts/enums/Customer';

export enum CustomerType {
  M1P1 = 'M1P1',
  M2P1 = 'M2P1',
  M1P2 = 'M1P2',
  M2P2 = 'M2P2',
}

export type FetchCustomerOnboardingReportDataType = {
  'Customer ID': number;
  'Journey Start Date': string;
  'Customer Name': string;
  'Onboarding Status': string;
  'Date of PAN Verified': Date;
  'Date of OTP Verified': Date;
  'Date of Bureau Fetched': Date;
  'Bureau Band': BureauRatingEnum;
  'Account Suspended': string;
  'Account Suspension Date': Date | null;
  'Source type': string | null;
};

export type FetchCreditScoreReportDataType = {
  'Customer ID': string | null;
  'Journey Start Date': string | null;
  'Customer Name': string | null;
  'Onboarding Status': string | null;
  Gender: string | null;
  Age: number | null;
  'Credit Band': string | null;
  'Latest Bureau Date': string | null;
  NTC: 'Yes' | 'No' | null;
  'Ontime Payments %': string | null;
  'Credit Utilization %': string | null;
  'Credit Age': string | null;
  'Total Accounts': string | null;
  'Credit Enquiries': string | null;
  'Total Active Accounts': string | null;
  'Total Closed Accounts': string | null;
  'Total Active CC Accounts': string | null;
  'Total Closed CC Accounts': string | null;
};

export type FetchCreditCardsReportDataType = {
  'Name Of Credit Card': string | null;
  Lender: string | null;
  Network: string | null;
  'Count of Total Additions': string | null;
  'Count of Verified Additions': string | null;
  'Count of unverified Additions': string | null;
  'Average age of verified users': string | null;
  'Average age of non-verified users': string | null;
};

export type FetchCustomerListingReportDataType = {
  'Customer ID': string | null;
  'Journey Start Date': string | null;
  'Onboarding Status': string | null;
  Age: number | null;
  Gender: string | null;
  'Credit Band': string | null;
  'Latest Bureau Date': string | null;
  'Total Verified Cards': number | null;
  'Total Unverified Cards': number | null;
  'Total Value Packs Purchased': number | null;
};

export type FetchValuePackReportDataType = {
  'Brand Pack ID': string | null;
  'Pack Name': string | null;
  'Count of Brands': number | null;
  Brand: string | null;
  Category: string | null;
  'Brand Pack Price': number | null;
  'Count of Active Purchases': number | null;
  'Count of Inactive Purchases': number | null;
  'Count of Total Purchases': number | null;
  'Average Age of Buyers': number | null;
  'Average Bureau Score of Buyers': number | null;
  'Count of Complimentary Pack': number | null;
};

export type FetchCustomerValuePackReportDataType = {
  'Customer ID': string | null;
  'Thriwe user ID': string | null;
  'Onboarding Date': string | null;
  Date: string | null;
  'Time of Purchase': string | null;
  'Airpay ID': number | null | 'NA';
  'Thriwe Object ID': string | null;
  'Pack Name': string | null;
  Amount: number | null;
  Category: string | null;
  'Org ID': string | null;
  'VP Payment Status': PaymentTransactionStatusEnum | null;
  'Payment Status': PaymentTransactionStatusEnum | null;
  'Thriwe Assignment Status': PaymentTransactionStatusEnum | null;
  'Merchant Transaction ID': string | null;
  'Called Refund API': boolean | null;
  'Is Refund Success': boolean | null;
  'Webhoook Payment Status': string | null;
  'Transaction Status': string | null;
  'Transaction Payment Status': string | null;
  Message: string | null;
  'Repeat Purchase': string | null;
  Rating: number | null;
  Feedback: string | null;
};

export type FetchSbmCustomerWelcomeOfferReportType = {
  'novio ID': string | null;
  'Mobile Number': number | null;
  'SBM novio Status': string | null;
  'Welcome Offer Selected': string | null;
  'Date(Date Of Selection)': string | null;
};

export type FetchSpenseCallbackReportType = {
  'Customer ID': string | null;
  Code: string | null;
  'Full Name': string | null;
  'Event Name': string | null;
  'Event Code': string | null;
  'Event Type': string | null;
  'Event Message': string | null;
  'Event Status': string | null;
  Response: string | null;
  Status: string | null;
  'Sub Status': string | null;
  'Created Date': string | null;
  'Created Time': string | null;
  'Is Last': string | null;
  'Credilio Lead ID': string | null;
  'Bureau Band': string | null;
};

export type FetchDcbSpenseCallbackReportType = {
  'Customer ID': string | null;
  Code: string | null;
  'Full Name': string | null;
  'Event Name': string | null;
  'Event Code': string | null;
  'Event Type': string | null;
  'Event Message': string | null;
  'Event Status': string | null;
  Response: string | null;
  Status: string | null;
  'Sub Status': string | null;
  'Created Date': string | null;
  'Created Time': string | null;
  'Is Last': string | null;
  'Credilio Lead ID': string | null;
  'Bureau Band': string | null;
};

export type FetchCustomerSbmSummaryReportType = {
  'Customer ID': string | null;
  'Customer Code': string | null;
  'Customer Mobile Number': string | null;
  'Customer Name': string | null;
  'Credit Limit': number | null;
  'Marital Status': string | null;
  Referer: string | null;
  'Utm Source': string | null;
  'Utm Campaign': string | null;
  Age: number | null;
  Gender: string | null;
  'Present Address': string | null;
  'Permanent Address': string | null;
  pincode: number | null;
  'Card Issued Date': string | null;
  'Virtual Card Activated': string | null;
  'Physical Card Eligible': string | null;
  'Dispatch Date': string | null;
  Awb: string | null;
  'Physical Card Activated': string | null;
  'Card Closed': string | null;
  'Card Blocked': string | null;
  'Statement Generation Date': string | null;
  'Bill Paid': string | null;
  'Payment Due Status': string | null;
  'Card Utilization': string | null;
  DPD: number | null;
  'Status Change Date': string | null;
  'Pos / Ecom Transaction Amount': number | null;
  'Domestic Atm Enabled': string | null;
  'Domestic Pos Enabled': string | null;
  'Domestic Online Enabled': string | null;
  'Domestic Contactless Enabled': string | null;
  'International Atm Enabled': string | null;
  'International Pos Enabled': string | null;
  'International online Enabled': string | null;
  'International Contactless Enabled': string | null;
  'International Enabled': string | null;
  'Dynamic Currency Conversion': string | null;
  'Top Ups Done': string | null;
  'Total Top ups': number | null;
  'Total Reward Coins Earned': number | null;
  'Promotional Reward Coins': number | null;
  'Sbm Reward Coins': number | null;
  'Total Used Reward Coins': number | null;
  'Fd Success Date': string | null;
  'Fd Refund Date': string | null;
  'Fd Created Date': string | null;
  'Kyc Initiated Date': string | null;
  'Kyc Completed Date': string | null;
  'Vkyc Attempt': number | null;
  'Refund Count': number | null;
  Threshold: number | null;
  'Total Utilized': number | null;
  'Total Utilization': number | null;
  'Available Limit': number | null;
};

export type FetchCustomerDcbSummaryReportType = {
  'Customer ID': string | null;
  'Customer Code': string | null;
  'Customer Mobile Number': string | null;
  'Customer Name': string | null;
  'Credit Limit': number | null;
  'Marital Status': string | null;
  Referer: string | null;
  'Utm Source': string | null;
  'Utm Campaign': string | null;
  Age: number | null;
  Gender: string | null;
  'Present Address': string | null;
  'Permanent Address': string | null;
  pincode: number | null;
  'Card Issued Date': string | null;
  'Virtual Card Activated': string | null;
  'Physical Card Eligible': string | null;
  'Dispatch Date': string | null;
  Awb: string | null;
  'Physical Card Activated': string | null;
  'Card Closed': string | null;
  'Card Blocked': string | null;
  'Statement Generation Date': string | null;
  'Bill Paid': string | null;
  'Payment Due Status': string | null;
  'Card Utilization': string | null;
  DPD: number | null;
  'Status Change Date': string | null;
  'Pos / Ecom Transaction Amount': number | null;
  'Domestic Atm Enabled': string | null;
  'Domestic Pos Enabled': string | null;
  'Domestic Online Enabled': string | null;
  'Domestic Contactless Enabled': string | null;
  'International Atm Enabled': string | null;
  'International Pos Enabled': string | null;
  'International online Enabled': string | null;
  'International Contactless Enabled': string | null;
  'International Enabled': string | null;
  'Dynamic Currency Conversion': string | null;
  'Top Ups Done': string | null;
  'Total Top ups': number | null;
  'Total Reward Coins Earned': number | null;
  'Promotional Reward Coins': number | null;
  'DCB Reward Coins': number | null;
  'Total Used Reward Coins': number | null;
  'Fd Success Date': string | null;
  'Fd Refund Date': string | null;
  'Fd Created Date': string | null;
  'Kyc Initiated Date': string | null;
  'Kyc Completed Date': string | null;
  'Vkyc Attempt': number | null;
  'Refund Count': number | null;
  Threshold: number | null;
  'Total Utilized': number | null;
  'Total Utilization': number | null;
  'Available Limit': number | null;
};

export type FetchCustomerSbmTransactionLedgerType = {
  'Customer ID': string | null;
  'Customer Code': string | null;
  'Customer Name': string | null;
  Type: string | null;
  'Sub Type': string | null;
  'Utilization Received': number | null;
  Threshold: number | null;
  'Credit limit': number | null;
  'Transaction Value': number | null;
  'Total utilized': number | null;
  'Total utilization Percentage': number | null;
  'Available Limit': number | null;
  'Created Date': string | null;
  'Is Manual Entry': string | null;
};

export type FetchCustomerDcbTransactionLedgerType = {
  'Customer ID': string | null;
  'Customer Code': string | null;
  'Customer Name': string | null;
  Type: string | null;
  'Sub Type': string | null;
  'Utilization Received': number | null;
  Threshold: number | null;
  'Credit limit': number | null;
  'Transaction Value': number | null;
  'Total utilized': number | null;
  'Total utilization Percentage': number | null;
  'Available Limit': number | null;
  'Created Date': string | null;
  'Is Manual Entry': string | null;
};

export type FetchRewardReportDataType = {
  'Customer ID': string | null;
  'Customer Mobile Number': number | null;
  'Brand Name': string | null;
  'Voucher Partner': string | null;
  'Voucher Denomination': number | null;
  'Amount Paid': number | null;
  'Product Code': string | null;
  'Order Id': string | null;
  'Payment Gateway': string | null;
  'Date of Purchase': string | null;
  'Time of Purchase': string | null;
  'Unique ID/Order ID': string | null;
  Discount: string | null;
  'Cost to Credilio': number | null;
  'Coins Redeemed': number | null;
  'Available Balance Before Txn': number | null;
  'Available Balance After Txn': number | null;
  'Payment Status': string | null;
  'Voucher redemption status': string | null;
  'SBM Card Issued': string | null;
  'DCB Card Issued': string | null;
  'YES Card Issued': string | null;
};

export type FetchLeadReportType = {
  'Lead ID': string | null;
  'Lead Date': string | null;
  'Advisor Code': string | null;
  'Assigned Advisor': string | null;
  'Organization Code': string | null;
  'Organization Name': string | null;
  'Current Relationship Manager Name': string | null;
  'Regional Sales Manager Name': string | null;
  'Channel Name': string | null;
  'Display Status': string | null;
  'Tech Status': string | null;
  'Current Sub Status': string | null;
  'Submit Date': string | null;
  'Card Issued Date': string | null;
  'Application Type': string | null;
  UTM_Source: string | null;
  UTM_Partnername: string | null;
  UTM_Campaign_Name: string | null;
  UTM_Org_code: string | null;
  UTM_Advisor_code: string | null;
  UTM_AgentId: string | null;
  UTM_Card: string | null;
  UTM_Customer_id: string | null;
  UTM_Apply_for: string | null;
  UTM_Term: string | null;
  UTM_Medium: string | null;
  GCL_Id: string | null;
  Source: string | null;
  'novio Customer Code': string | null;
  'FD Amount': string | null;
  af_ad: string | null;
  af_c_id: string | null;
  af_ad_id: string | null;
  af_adset: string | null;
  campaign: string | null;
  af_channel: string | null;
  af_adset_id: string | null;
  media_source: string | null;
  campaign_type: string | null;
  advertising_id: string | null;
  is_retargeting: string | null;
  Lender: string | null;
  'Last Payment Date': string | null;
  'VKYC URL': string | null;
};

export type FetchReferEarnReferralReportType = {
  'Referrer Novio ID': string | null;
  'Referrer Bank Account Type Count': number | null;
  'Referrer Credit Account Type Count': number | null;
  'Referrer Latest Bank VPA': string | null;
  'Referrer Latest VPA Created At': string | null;
  'Referrer Lender Name': string | null;
  'Referrer Credilio Lead ID': string | null;
  'Referrer Journey Start Date': string | null;
  'Referrer Journey Start Time': string | null;
  'Referrer Status': string | null;
  'Referrer Sub Status': string | null;
  'Referee Novio ID': string | null;
  'Referee Bank Account Type Count': number | null;
  'Referee Credit Account Type Count': number | null;
  'Referee Latest Bank VPA': string | null;
  'Referee Latest VPA Created At': string | null;
  'Referee Registration Date': string | null;
  'Referee Registration Time': string | null;
  'Referral Date': string | null;
  'Referee Lender Name': string | null;
  'Referee Credilio Lead ID': string | null;
  'Referee Journey Start Date': string | null;
  'Referee Journey Start Time': string | null;
  'Referee Status': string | null;
  'Referee Sub Status': string | null;
  'Referee Card Issued Date': string | null;
  'Referee Card Issued Time': string | null;
  Threshold: string | null;
  'Campaign Name': string | null;
  'Referral Number': number | null;
};

class AdminReportDownloadLogService {
  public async fetchReportLogs({
    adminId,
    type,
    durationHours = 48,
    page,
    limit,
  }: {
    adminId: number;
    type: AdminReportEnum;
    durationHours?: number;
    page: number;
    limit: number;
  }): Promise<AdminReportDownloadLog[]> {
    const fromDate = DateTime.now().minus({ hours: durationHours }).toSQL() as string;

    return AdminReportDownloadLog.query()
      .where({ type, adminId })
      .andWhere('createdAt', '>=', fromDate)
      .orderBy('createdAt', 'desc')
      .paginate(page, limit);
  }
}

export default new AdminReportDownloadLogService();
