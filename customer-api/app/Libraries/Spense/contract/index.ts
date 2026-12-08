export enum SbmTransactionSegmentEnum {
  OFFLINE = 'OFFLINE',
  ONLINE = 'ONLINE',
  UPI = 'UPI',
  REFUND = 'REFUND',
  ONLINE_REFUND = 'ONLINE_REFUND',
  OFFLINE_REFUND = 'OFFLINE_REFUND',
  UPI_REFUND = 'UPI_REFUND',
  UPI_REVERSAL = 'UPI_REVERSAL',
}

export type SbmRewardsPointType = {
  transactionSegment: SbmTransactionSegmentEnum;
  value: string;
};
