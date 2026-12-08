import Excel from 'exceljs';
import { DateTime } from 'luxon';
import fs from 'fs';
import path from 'path';
import { FileIngestionErrorTypeEnum } from 'Contracts/enums/FileIngestion';

export type FileValidationResultType = {
  isValid: boolean;
  errorType?: FileIngestionErrorTypeEnum;
  errorMessage?: string;
  details?: Record<string, unknown>;
};

/**
 * Convert raw Excel cell value to string for display
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rawValueToString(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value);
}

export type DcbEarnRecordType = {
  transactionId: string;
  entityId: string;
  fromDateTime: string;
  toDateTime: string;
  pointsEarned: string;
  reportingDate: string;
};

export type DcbBurnRecordType = {
  entityId: string;
  rewardBurn: number;
  burnDate: DateTime;
  reportingDate: DateTime;
};

export type FileParseErrorType = {
  row: number;
  field: string;
  message: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
};

export type FileParseResultType<T> = {
  success: boolean;
  records: T[];
  errors: FileParseErrorType[];
};

class DcbFileParserService {
  private static readonly EARN_FILE_REQUIRED_COLUMNS = [
    'Transaction ID',
    'Entity ID',
    'From Date',
    'To Date',
    'Points Earned',
    'Date of Reporting',
  ];

  private static readonly MAX_FILE_SIZE_MB = 50;

  private static readonly MIN_FILE_SIZE_BYTES = 100;

  private static readonly ALLOWED_EXTENSIONS = ['xlsx', 'xls'];

  private static readonly DATE_FORMATS = [
    'yyyy-MM-dd',
    'dd/MM/yyyy',
    'd/M/yyyy',
    'dd-MM-yyyy',
    'd-M-yyyy',
    'MM/dd/yyyy',
    'MM-dd-yyyy',
    'yyyy/MM/dd',
    'dd MMM yyyy',
    'd MMM yyyy',
    'dd MMMM yyyy',
    'd MMMM yyyy',
    'MMM dd, yyyy',
    'MMM d, yyyy',
    // 2-digit year variants (e.g. 3/9/26, 03/09/26)
    'M/d/yy',
    'MM/dd/yy',
    'd/M/yy',
    'dd/MM/yy',
    'M-d-yy',
    'd-M-yy',
    'dd-MM-yy',
    'MM-dd-yy',
  ];

  /**
   * Validate earn file before parsing
   */
  public async validateEarnFile(filePath: string): Promise<FileValidationResultType> {
    // 1. Check file exists
    if (!fs.existsSync(filePath)) {
      return {
        isValid: false,
        errorType: FileIngestionErrorTypeEnum.FILE_NOT_FOUND,
        errorMessage: `File not found: ${filePath}`,
      };
    }

    // 2. Check file extension
    const ext = path.extname(filePath).toLowerCase().replace('.', '');
    if (!DcbFileParserService.ALLOWED_EXTENSIONS.includes(ext)) {
      return {
        isValid: false,
        errorType: FileIngestionErrorTypeEnum.INVALID_FORMAT,
        errorMessage: `Invalid file format. Expected: ${DcbFileParserService.ALLOWED_EXTENSIONS.join(
          ', ',
        )}. Got: ${ext}`,
        details: { expected: DcbFileParserService.ALLOWED_EXTENSIONS, received: ext },
      };
    }

    // 3. Check file size
    try {
      const stats = await fs.promises.stat(filePath);
      const fileSizeInMB = stats.size / (1024 * 1024);

      if (stats.size < DcbFileParserService.MIN_FILE_SIZE_BYTES) {
        return {
          isValid: false,
          errorType: FileIngestionErrorTypeEnum.FILE_EMPTY,
          errorMessage: `File is empty or too small. Size: ${stats.size} bytes`,
          details: { fileSize: stats.size, minRequired: DcbFileParserService.MIN_FILE_SIZE_BYTES },
        };
      }

      if (fileSizeInMB > DcbFileParserService.MAX_FILE_SIZE_MB) {
        return {
          isValid: false,
          errorType: FileIngestionErrorTypeEnum.FILE_SIZE_EXCEEDED,
          errorMessage: `File size exceeds limit. Max: ${
            DcbFileParserService.MAX_FILE_SIZE_MB
          }MB. Actual: ${fileSizeInMB.toFixed(2)}MB`,
          details: { fileSizeInMB, maxAllowedMB: DcbFileParserService.MAX_FILE_SIZE_MB },
        };
      }
    } catch (error) {
      return {
        isValid: false,
        errorType: FileIngestionErrorTypeEnum.CORRUPT_FILE,
        errorMessage: `Unable to read file stats: ${error.message}`,
      };
    }

    // 4. Try to open and validate Excel structure
    try {
      const workbook = new Excel.Workbook();
      await workbook.xlsx.readFile(filePath);

      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        return {
          isValid: false,
          errorType: FileIngestionErrorTypeEnum.CORRUPT_FILE,
          errorMessage: 'No worksheet found in the Excel file',
        };
      }

      // 5. Check for data rows
      if (worksheet.actualRowCount < 2) {
        return {
          isValid: false,
          errorType: FileIngestionErrorTypeEnum.NO_DATA_ROWS,
          errorMessage: 'File contains no data rows (only header or empty)',
          details: { rowCount: worksheet.actualRowCount },
        };
      }

      // 6. Validate required columns
      const rawHeaders = worksheet.getRow(1).values as string[];
      const normalizedHeaders = rawHeaders.filter(Boolean).map((h) => String(h).trim().toLowerCase());

      const headerMapping: Record<string, string> = {
        'transaction id': 'Transaction ID',
        'entity id': 'Entity ID',
        'from date': 'From Date',
        'to date': 'To Date',
        'points earned': 'Points Earned',
        'date of reporting': 'Date of Reporting',
      };

      const foundColumns = normalizedHeaders.map((h) => headerMapping[h] || h);
      const missingColumns = DcbFileParserService.EARN_FILE_REQUIRED_COLUMNS.filter(
        (col) => !foundColumns.includes(col),
      );

      if (missingColumns.length > 0) {
        return {
          isValid: false,
          errorType: FileIngestionErrorTypeEnum.MISSING_COLUMNS,
          errorMessage: `Missing required columns: ${missingColumns.join(', ')}`,
          details: { missingColumns, foundColumns },
        };
      }

      return { isValid: true };
    } catch (error) {
      return {
        isValid: false,
        errorType: FileIngestionErrorTypeEnum.CORRUPT_FILE,
        errorMessage: `File is corrupt or cannot be parsed: ${error.message}`,
      };
    }
  }

  /**
   * Parse DCB earn rewards file
   */
  public async parseEarnFile(filePath: string): Promise<FileParseResultType<DcbEarnRecordType>> {
    const workbook = new Excel.Workbook();
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.worksheets[0];

    const records: DcbEarnRecordType[] = [];
    const errors: FileParseErrorType[] = [];

    const rawHeaders = worksheet.getRow(1).values as string[];

    // Normalize headers: trim spaces and standardize case
    const headerMapping: Record<string, string> = {
      'transaction id': 'Transaction ID',
      'entity id': 'Entity ID',
      'from date': 'From Date',
      'to date': 'To Date',
      'points earned': 'Points Earned',
      'date of reporting': 'Date of Reporting',
    };

    const headers = rawHeaders.map((h) => {
      if (!h) {
        return h;
      }
      const normalized = String(h).trim().toLowerCase();
      return headerMapping[normalized] || h;
    });

    for (let i = 2; i <= worksheet.actualRowCount; i++) {
      const row = worksheet.getRow(i).values as unknown[];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rowData: Record<string, any> = {};

      headers.forEach((header, index) => {
        if (header) {
          rowData[header] = row[index];
        }
      });

      try {
        // Validate mandatory fields
        const validationErrors = this.validateEarnRecord(rowData, i);

        if (validationErrors.length > 0) {
          // Store raw values for display in report
          const rawData = {
            transactionId: rawValueToString(rowData['Transaction ID']),
            entityId: rawValueToString(rowData['Entity ID']),
            fromDateTime: rawValueToString(rowData['From Date']),
            toDateTime: rawValueToString(rowData['To Date']),
            pointsEarned: rawValueToString(rowData['Points Earned']),
            reportingDate: rawValueToString(rowData['Date of Reporting']),
          };

          // Add raw data to each error
          validationErrors.forEach((err) => {
            err.data = { ...err.data, rawData };
          });

          errors.push(...validationErrors);

          // Still push record with available data for storage in raw table
          const fromDateTime = this.parseDate(rowData['From Date']);
          const toDateTime = this.parseDate(rowData['To Date']);
          const reportingDate = this.parseDate(rowData['Date of Reporting']);

          records.push({
            transactionId: rowData['Transaction ID'] ? String(rowData['Transaction ID']).trim() : '',
            entityId: rowData['Entity ID'] ? String(rowData['Entity ID']).trim() : '',
            fromDateTime: fromDateTime.isValid ? fromDateTime.toFormat('yyyy-MM-dd') : rawData.fromDateTime,
            toDateTime: toDateTime.isValid ? toDateTime.toFormat('yyyy-MM-dd') : rawData.toDateTime,
            pointsEarned:
              rowData['Points Earned'] !== undefined && rowData['Points Earned'] !== null
                ? String(rowData['Points Earned']).trim()
                : rawData.pointsEarned,
            reportingDate: reportingDate.isValid ? reportingDate.toFormat('yyyy-MM-dd') : rawData.reportingDate,
          });
          continue;
        }

        const fromDateTime = this.parseDate(rowData['From Date']);
        const toDateTime = this.parseDate(rowData['To Date']);
        const reportingDate = this.parseDate(rowData['Date of Reporting']);

        records.push({
          transactionId: String(rowData['Transaction ID']).trim(),
          entityId: String(rowData['Entity ID']).trim(),
          fromDateTime: fromDateTime.toFormat('yyyy-MM-dd'),
          toDateTime: toDateTime.toFormat('yyyy-MM-dd'),
          pointsEarned: String(rowData['Points Earned']).trim(),
          reportingDate: reportingDate.toFormat('yyyy-MM-dd'),
        });
      } catch (error) {
        // Store raw values for display in report
        const rawData = {
          transactionId: rawValueToString(rowData['Transaction ID']),
          entityId: rawValueToString(rowData['Entity ID']),
          fromDateTime: rawValueToString(rowData['From Date']),
          toDateTime: rawValueToString(rowData['To Date']),
          pointsEarned: rawValueToString(rowData['Points Earned']),
          reportingDate: rawValueToString(rowData['Date of Reporting']),
        };

        errors.push({
          row: i,
          field: 'unknown',
          message: error.message,
          data: { ...rowData, rawData },
        });

        // Try to push partial record with raw values
        try {
          const fromDateTime = this.parseDate(rowData['From Date'] || '');
          const toDateTime = this.parseDate(rowData['To Date'] || '');
          const reportingDate = this.parseDate(rowData['Date of Reporting'] || '');

          records.push({
            transactionId: rowData['Transaction ID'] ? String(rowData['Transaction ID']).trim() : rawData.transactionId,
            entityId: rowData['Entity ID'] ? String(rowData['Entity ID']).trim() : rawData.entityId,
            fromDateTime: fromDateTime.isValid ? fromDateTime.toFormat('yyyy-MM-dd') : rawData.fromDateTime,
            toDateTime: toDateTime.isValid ? toDateTime.toFormat('yyyy-MM-dd') : rawData.toDateTime,
            pointsEarned:
              rowData['Points Earned'] !== undefined && rowData['Points Earned'] !== null
                ? String(rowData['Points Earned']).trim()
                : rawData.pointsEarned,
            reportingDate: reportingDate.isValid ? reportingDate.toFormat('yyyy-MM-dd') : rawData.reportingDate,
          });
        } catch {
          // If even partial record fails, use raw values
          records.push({
            transactionId: rawData.transactionId || 'INVALID',
            entityId: rawData.entityId || 'INVALID',
            fromDateTime: rawData.fromDateTime,
            toDateTime: rawData.toDateTime,
            pointsEarned: rawData.pointsEarned,
            reportingDate: rawData.reportingDate,
          });
        }
      }
    }

    // Check for duplicate entityId + transactionId combinations
    const duplicateErrors = this.checkForDuplicates(records);
    if (duplicateErrors.length > 0) {
      errors.push(...duplicateErrors);
    }

    return {
      success: errors.length === 0,
      records,
      errors,
    };
  }

  /**
   * Check for duplicate entityId + transactionId combinations in records
   */
  private checkForDuplicates(records: DcbEarnRecordType[]): FileParseErrorType[] {
    const errors: FileParseErrorType[] = [];
    const seen = new Map<string, number[]>();

    records.forEach((record, index) => {
      // Include fromDateTime in duplicate key
      const key = `${record.entityId}|${record.transactionId}|${record.fromDateTime}`;
      const rowNumber = index + 2; // Excel row number (header is row 1, data starts at row 2)

      const existingRows = seen.get(key);
      if (existingRows) {
        existingRows.push(rowNumber);
      } else {
        seen.set(key, [rowNumber]);
      }
    });

    // Report all duplicate rows
    seen.forEach((rowNumbers, key) => {
      if (rowNumbers.length > 1) {
        const [entityId, transactionId, fromDateTime] = key.split('|');
        rowNumbers.forEach((rowNumber) => {
          errors.push({
            row: rowNumber,
            field: 'entityId + transactionId + fromDateTime',
            message: `Duplicate combination of Entity ID "${entityId}", Transaction ID "${transactionId}", and From Date "${fromDateTime}" found in rows: ${rowNumbers.join(
              ', ',
            )}`,
            data: { entityId, transactionId, fromDateTime, duplicateRows: rowNumbers },
          });
        });
      }
    });

    return errors;
  }

  /**
   * Parse DCB burn rewards file (for verification)
   */
  public async parseBurnFile(filePath: string): Promise<FileParseResultType<DcbBurnRecordType>> {
    const workbook = new Excel.Workbook();
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.worksheets[0];

    const records: DcbBurnRecordType[] = [];
    const errors: FileParseErrorType[] = [];

    const headers = worksheet.getRow(1).values as string[];

    for (let i = 2; i <= worksheet.actualRowCount; i++) {
      const row = worksheet.getRow(i).values as unknown[];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rowData: Record<string, any> = {};

      headers.forEach((header, index) => {
        if (header) {
          rowData[header] = row[index];
        }
      });

      try {
        const validationErrors = this.validateBurnRecord(rowData, i);

        if (validationErrors.length > 0) {
          errors.push(...validationErrors);
          continue;
        }

        records.push({
          entityId: String(rowData['Entity ID']).trim(),
          rewardBurn: parseInt(rowData['Reward Burn']),
          burnDate: this.parseDate(rowData['Burn Date']),
          reportingDate: this.parseDate(rowData['Date of Reporting']),
        });
      } catch (error) {
        errors.push({
          row: i,
          field: 'unknown',
          message: error.message,
          data: rowData,
        });
      }
    }

    return {
      success: errors.length === 0,
      records,
      errors,
    };
  }

  /**
   * Validate earn record
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private validateEarnRecord(row: any, rowNumber: number): FileParseErrorType[] {
    const errors: FileParseErrorType[] = [];

    if (!row['Transaction ID']) {
      errors.push({
        row: rowNumber,
        field: 'Transaction ID',
        message: 'Transaction ID is mandatory',
        data: row,
      });
    } else {
      // Validate Transaction ID format and length
      const transactionId = String(row['Transaction ID']).trim();

      // Check maximum length
      if (transactionId.length > 15) {
        errors.push({
          row: rowNumber,
          field: 'Transaction ID',
          message: `Transaction ID exceeds maximum length of 15 characters (got ${transactionId.length})`,
          data: row,
        });
      }

      // Check minimum length (must have at least 6 characters for the numeric part)
      if (transactionId.length < 6) {
        errors.push({
          row: rowNumber,
          field: 'Transaction ID',
          message: 'Transaction ID must be at least 6 characters long',
          data: row,
        });
      }

      // Validate format: last 6 characters must be numeric
      if (transactionId.length >= 6) {
        const lastSixChars = transactionId.slice(-6);

        if (!/^\d{6}$/.test(lastSixChars)) {
          errors.push({
            row: rowNumber,
            field: 'Transaction ID',
            message: 'Last 6 characters of Transaction ID must be numeric',
            data: row,
          });
        }
      }
    }

    if (!row['Entity ID']) {
      errors.push({
        row: rowNumber,
        field: 'Entity ID',
        message: 'Entity ID is mandatory',
        data: row,
      });
    }

    if (!row['From Date']) {
      errors.push({
        row: rowNumber,
        field: 'From Date',
        message: 'From Date is mandatory',
        data: row,
      });
    } else {
      try {
        const fromDate = this.parseDate(row['From Date']);
        if (fromDate > DateTime.now().startOf('day')) {
          errors.push({
            row: rowNumber,
            field: 'From Date',
            message: `From Date cannot be a future date: "${fromDate.toFormat('yyyy-MM-dd')}"`,
            data: row,
          });
        }
      } catch (error) {
        errors.push({
          row: rowNumber,
          field: 'From Date',
          message: `Invalid date format: ${error.message}`,
          data: row,
        });
      }
    }

    if (!row['To Date']) {
      errors.push({
        row: rowNumber,
        field: 'To Date',
        message: 'To Date is mandatory',
        data: row,
      });
    } else {
      try {
        const toDate = this.parseDate(row['To Date']);
        if (toDate > DateTime.now().startOf('day')) {
          errors.push({
            row: rowNumber,
            field: 'To Date',
            message: `To Date cannot be a future date: "${toDate.toFormat('yyyy-MM-dd')}"`,
            data: row,
          });
        }
      } catch (error) {
        errors.push({
          row: rowNumber,
          field: 'To Date',
          message: `Invalid date format: ${error.message}`,
          data: row,
        });
      }
    }

    if (
      row['Points Earned'] === undefined ||
      row['Points Earned'] === null ||
      String(row['Points Earned']).trim() === ''
    ) {
      errors.push({
        row: rowNumber,
        field: 'Points Earned',
        message: 'Points Earned is mandatory',
        data: row,
      });
    } else {
      // Validate if it's a valid number
      const pointsValue = String(row['Points Earned']).trim();
      if (isNaN(Number(pointsValue))) {
        errors.push({
          row: rowNumber,
          field: 'Points Earned',
          message: `Invalid number format: "${pointsValue}" is not a valid number`,
          data: row,
        });
      }
    }

    if (!row['Date of Reporting']) {
      errors.push({
        row: rowNumber,
        field: 'Date of Reporting',
        message: 'Date of Reporting is mandatory',
        data: row,
      });
    } else {
      try {
        const reportingDate = this.parseDate(row['Date of Reporting']);
        if (reportingDate > DateTime.now().startOf('day')) {
          errors.push({
            row: rowNumber,
            field: 'Date of Reporting',
            message: `Date of Reporting cannot be a future date: "${reportingDate.toFormat('yyyy-MM-dd')}"`,
            data: row,
          });
        }
      } catch (error) {
        errors.push({
          row: rowNumber,
          field: 'Date of Reporting',
          message: `Invalid date format: ${error.message}`,
          data: row,
        });
      }
    }

    return errors;
  }

  /**
   * Validate burn record
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private validateBurnRecord(row: any, rowNumber: number): FileParseErrorType[] {
    const errors: FileParseErrorType[] = [];

    if (!row['Entity ID']) {
      errors.push({
        row: rowNumber,
        field: 'Entity ID',
        message: 'Entity ID is mandatory',
        data: row,
      });
    }

    if (row['Reward Burn'] === undefined || row['Reward Burn'] === null) {
      errors.push({
        row: rowNumber,
        field: 'Reward Burn',
        message: 'Reward Burn is mandatory',
        data: row,
      });
    } else if (isNaN(parseInt(row['Reward Burn'])) || parseInt(row['Reward Burn']) < 0) {
      errors.push({
        row: rowNumber,
        field: 'Reward Burn',
        message: 'Reward Burn must be a positive number',
        data: row,
      });
    }

    if (!row['Burn Date']) {
      errors.push({
        row: rowNumber,
        field: 'Burn Date',
        message: 'Burn Date is mandatory',
        data: row,
      });
    } else {
      try {
        this.parseDate(row['Burn Date']);
      } catch (error) {
        errors.push({
          row: rowNumber,
          field: 'Burn Date',
          message: `Invalid date format: ${error.message}`,
          data: row,
        });
      }
    }

    if (!row['Date of Reporting']) {
      errors.push({
        row: rowNumber,
        field: 'Date of Reporting',
        message: 'Date of Reporting is mandatory',
        data: row,
      });
    } else {
      try {
        this.parseDate(row['Date of Reporting']);
      } catch (error) {
        errors.push({
          row: rowNumber,
          field: 'Date of Reporting',
          message: `Invalid date format: ${error.message}`,
          data: row,
        });
      }
    }

    return errors;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private parseDate(value: any): DateTime {
    if (!value) {
      throw new Error('Empty date value');
    }

    // Excel stores dates as serial numbers
    if (typeof value === 'number') {
      const excelEpoch = new Date(1899, 11, 30);
      const jsDate = new Date(excelEpoch.getTime() + value * 86400000);
      return DateTime.fromJSDate(jsDate);
    }

    // ExcelJS can return a JS Date object for date-typed cells
    if (value instanceof Date) {
      return DateTime.fromJSDate(value);
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();

      // ISO handles yyyy-MM-ddTHH:mm:ss, yyyy-MM-dd with timezone, etc.
      const isoDate = DateTime.fromISO(trimmed);
      if (isoDate.isValid) {
        return isoDate;
      }

      for (const fmt of DcbFileParserService.DATE_FORMATS) {
        const date = DateTime.fromFormat(trimmed, fmt);
        if (date.isValid) {
          return date;
        }
      }

      throw new Error(
        `Unable to parse date: "${trimmed}". Supported formats: ${DcbFileParserService.DATE_FORMATS.join(', ')}`,
      );
    }

    throw new Error(`Invalid date type: ${typeof value}`);
  }
}

export default new DcbFileParserService();
