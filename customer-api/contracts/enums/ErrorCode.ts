export enum SignzyErrorCodeEnum {
  SIGNZY_PAN_NUMBER_NOT_FOUND = 'Pan Number Not Found',
  SIGNZY_UPSTREAM_DATA_ERROR = 'Error in getting data from Upstream',
}

export enum KafkaErrorCodeEnum {
  KAFKA_TOPIC_ERROR = 'This server does not host this topic-partition',
}

export enum SmsErrorCodeEnum {
  SMS_FAILED_REQUEST_ERROR = 'Request failed with status code \\d+',
}

export enum ThriweErrorCodeEnum {
  THRIWE_INTERNAL_SERVER_ERROR = 'Internal Server Error',
  THRIWE_UNABLE_TO_PROCESS = 'Unable to process your request, please try again later',
  THRIWE_DATA_NOT_FOUND = 'Data not found',
  THRIWE_API_FAILED = 'THRIWE_API_FAILED',
  THRIWE_DATA_MISMATCH = 'Thriwe - Group category or Price is missing',
}

export enum MtuzoErrorCodeEnum {
  MTUZO_API_FAILED = 'MTUZO_API_FAILED',
  MTUZO_INVALID_CREDENTIALS = 'Invalid API Credentials',
  MTUZO_THRESHOLD_EXHAUSTED = 'Monthly Threshold exhausted',
  MTUZO_MISSING_PARAMETER = 'Missing required parameter',
}

export enum SpenseErrorCodeEnum {
  SPENSE_STREAM_TIMEOUT_ERROR = 'SPENSE_STREAM_TIMEOUT_ERROR',
}
