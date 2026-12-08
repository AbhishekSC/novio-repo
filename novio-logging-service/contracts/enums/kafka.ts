export enum KafkaMessageFailureReasonEnum {
  CLICKHOUSE_INSERT_FAILED = 'CLICKHOUSE_INSERT_FAILED',
}

export enum KafkaErrorCodeEnum {
  GROUP_COORDINATOR_NOT_AVAILABLE = 'The group coordinator is not available',
  NOT_COORDINATOR_FOR_GROUP = 'This server is not the coordinator for this group',
  ILLEGAL_GENERATION = 'Specified group generation id is not valid',
  REBALANCE_IN_PROGRESS = 'The group is rebalancing, so a rejoin is needed',
}
