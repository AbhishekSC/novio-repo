export enum DcbFileTypeEnum {
  EARN = 'EARN',
  BURN = 'BURN',
}

export enum DcbFileStatusEnum {
  DOWNLOADED = 'DOWNLOADED',
  PARSING = 'PARSING',
  PROCESSING = 'PROCESSING',
  // All rows forwarded to reward-service; waiting for its per-row ack before
  // the file can be finalized (report generated, completion email sent).
  AWAITING_REWARD_SERVICE_ACK = 'AWAITING_REWARD_SERVICE_ACK',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum FileSourceEnum {
  DCB = 'DCB',
}

export enum DcbFileNamingPatternEnum {
  EARN = 'DCB_EARN_REWARDS_{YYYY-MM-DD}.xlsx',
  BURN = 'DCB_BURN_REWARDS_{YYYY-MM-DD}.xlsx',
}
