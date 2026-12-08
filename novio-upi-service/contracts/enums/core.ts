export enum RequestHeaderEnum {
  X_BINDING_SIGNATURE = 'x-binding-signature',
  X_APP_VERSION = 'x-app-version',
  X_NOVIO_CODE = 'x-novio-code',
}

export enum LoggingLogTypeEnum {
  API_REQUEST = 'api_request',
  API_SDK_REQUEST = 'api_sdk_request',
  REQUEST_RESPONSE = 'request_response',
  DEBUGGING = 'debugging',
}

export enum LoggingIdentifierEnum {
  GENERATE_TOKEN = 'generate_token',
  API_SDK_REQUEST = 'api_sdk_request',
  UPI_QUEUE_PROCESSING = 'upi_queue_processing',
}
