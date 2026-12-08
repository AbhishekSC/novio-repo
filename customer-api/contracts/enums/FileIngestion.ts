export enum FileIngestionErrorTypeEnum {
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  INVALID_FORMAT = 'INVALID_FORMAT',
  CORRUPT_FILE = 'CORRUPT_FILE',
  MISSING_COLUMNS = 'MISSING_COLUMNS',
  FILE_SIZE_EXCEEDED = 'FILE_SIZE_EXCEEDED',
  FILE_EMPTY = 'FILE_EMPTY',
  NO_DATA_ROWS = 'NO_DATA_ROWS',
  SFTP_CONNECTION_ERROR = 'SFTP_CONNECTION_ERROR',
  SFTP_AUTHENTICATION_ERROR = 'SFTP_AUTHENTICATION_ERROR',
  SFTP_FILE_NOT_FOUND = 'SFTP_FILE_NOT_FOUND',
  SFTP_ERROR = 'SFTP_ERROR',
  PARSE_ERROR = 'PARSE_ERROR',
}

export enum FileIngestionStatusEnum {
  SUCCESS = 'SUCCESS',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
}

export const FileIngestionErrorTypeLabels: Record<FileIngestionErrorTypeEnum, string> = {
  [FileIngestionErrorTypeEnum.FILE_NOT_FOUND]: 'File Not Found',
  [FileIngestionErrorTypeEnum.INVALID_FORMAT]: 'Invalid File Format',
  [FileIngestionErrorTypeEnum.CORRUPT_FILE]: 'Corrupt/Unreadable File',
  [FileIngestionErrorTypeEnum.MISSING_COLUMNS]: 'Missing Required Columns',
  [FileIngestionErrorTypeEnum.FILE_SIZE_EXCEEDED]: 'File Size Exceeded',
  [FileIngestionErrorTypeEnum.FILE_EMPTY]: 'File Empty',
  [FileIngestionErrorTypeEnum.NO_DATA_ROWS]: 'No Data Rows',
  [FileIngestionErrorTypeEnum.SFTP_CONNECTION_ERROR]: 'SFTP Connection Failed',
  [FileIngestionErrorTypeEnum.SFTP_AUTHENTICATION_ERROR]: 'SFTP Authentication Failed',
  [FileIngestionErrorTypeEnum.SFTP_FILE_NOT_FOUND]: 'File Not Found on SFTP Server',
  [FileIngestionErrorTypeEnum.SFTP_ERROR]: 'SFTP Error',
  [FileIngestionErrorTypeEnum.PARSE_ERROR]: 'Parse Error',
};

export const FileIngestionErrorTypeDescriptions: Record<FileIngestionErrorTypeEnum, string> = {
  [FileIngestionErrorTypeEnum.FILE_NOT_FOUND]: 'The specified file could not be found in the local system.',
  [FileIngestionErrorTypeEnum.INVALID_FORMAT]:
    'The file format is not supported. Please ensure the file is in the correct format (xlsx, xls).',
  [FileIngestionErrorTypeEnum.CORRUPT_FILE]:
    'The file appears to be corrupted or cannot be opened. Please verify the file integrity.',
  [FileIngestionErrorTypeEnum.MISSING_COLUMNS]:
    'The file is missing one or more required columns. Please check the file structure.',
  [FileIngestionErrorTypeEnum.FILE_SIZE_EXCEEDED]:
    'The file size exceeds the maximum allowed limit. Please reduce the file size.',
  [FileIngestionErrorTypeEnum.FILE_EMPTY]: 'The file is empty or contains insufficient data.',
  [FileIngestionErrorTypeEnum.NO_DATA_ROWS]:
    'The file contains headers but no data rows. Please ensure the file has data to process.',
  [FileIngestionErrorTypeEnum.SFTP_CONNECTION_ERROR]:
    'Unable to connect to the SFTP server. Please check network connectivity and server availability.',
  [FileIngestionErrorTypeEnum.SFTP_AUTHENTICATION_ERROR]:
    'SFTP authentication failed. Please verify the credentials (username/password) are correct and not expired.',
  [FileIngestionErrorTypeEnum.SFTP_FILE_NOT_FOUND]:
    'The specified file was not found on the SFTP server. Please verify the file path and ensure the file has been uploaded.',
  [FileIngestionErrorTypeEnum.SFTP_ERROR]:
    'An error occurred while communicating with the SFTP server. Please check SFTP server status.',
  [FileIngestionErrorTypeEnum.PARSE_ERROR]:
    'An error occurred while parsing the file contents. Please verify the file format and data.',
};
