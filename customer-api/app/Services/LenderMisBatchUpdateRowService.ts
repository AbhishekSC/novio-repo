import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { BaseLenderMisProcess } from './LenderMis/BaseLenderMisProcess';
import LenderMisProcessService from './LenderMis/LenderMisProcessService';
import { LenderEnum } from 'Contracts/enums/Lender';
import Utils from 'App/Utils/Utils';
import CredilioGildMis from 'App/Models/CredilioGildMis';
import { CredilioGildMisExportType, CredilioGildMisRowPayloadType } from './LenderMis/Lenders/CredilioGildMis';
import BatchUpdate from 'App/Models/BatchUpdate';
import { validator } from '@ioc:Adonis/Core/Validator';
import CredilioGildMisCreateValidator from 'App/Validators/Models/CredilioGildMisCreateValidator';
import * as util from 'util';
import ExcelJS from 'exceljs';
import UnProcessableException from 'App/Exceptions/UnProcessableException';

type NewRow = CredilioGildMisRowPayloadType & {
  batchId: number;
  errorDetails?: string;
  error?: boolean;
  isValid?: boolean;
};

type Primitive = string | number | boolean | undefined;
type ExcelHeaders = string[];
const readFileAsync = util.promisify(fs.readFile);

class LenderMisBatchUpdateRowService {
  public async validateLenderMisHeaders(data: { lenderId: LenderEnum; filePath: string }): Promise<boolean> {
    try {
      let sheet;
      const lenderMisProcessService = new LenderMisProcessService();
      const processService: BaseLenderMisProcess = await lenderMisProcessService.getLenderMisClass(data.lenderId);

      const localFilePath = path.join(os.tmpdir(), data.filePath);
      const buffer = await readFileAsync(localFilePath);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const workSheetName = workbook.worksheets[0].name;

      if (workSheetName !== undefined) {
        sheet = workbook.getWorksheet(workSheetName);
      } else {
        throw { message: 'Sheet name not defined' };
      }

      if (!sheet) {
        throw { message: `Required sheet not found in uploaded Excel file.` };
      }

      return processService.validateHeaders(sheet);
    } catch (error) {
      throw error;
    }
  }

  public async storeLenderMisFile(data: { lenderId: LenderEnum; filePath: string; batchId: number }): Promise<boolean> {
    const lenderMisProcessService = new LenderMisProcessService();
    const processService: BaseLenderMisProcess = await lenderMisProcessService.getLenderMisClass(data.lenderId);

    const localFilePath = path.join(os.tmpdir(), data.filePath);
    const buffer = await readFileAsync(localFilePath);
    await Utils.unlink(data.filePath);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const constants = processService.getConstants();
    const workSheetName = workbook.worksheets[0].name;
    const sheet = workbook.getWorksheet(workSheetName);
    if (!sheet) {
      throw new UnProcessableException('Unable to read required sheet in Excel');
    }

    let totalCount = 0;
    let errorCount = 0;

    const excelData = this.extractExcelData(sheet);
    const excelRowsMapping = constants.headers;

    const mappedExcelData = excelData
      .map((row) => {
        const mappedRow: Record<string, string | undefined> = {};
        if (!Utils.isEmptyObject(row)) {
          Object.keys(excelRowsMapping).forEach((key) => {
            const excelHeader = excelRowsMapping[key as keyof typeof excelRowsMapping];
            const cellValue = (row as Record<string, string>)[excelHeader];
            if (cellValue !== undefined) {
              mappedRow[key] = cellValue;
            }
          });
          if (Object.values(mappedRow).some((value) => value !== undefined)) {
            return mappedRow;
          }
        }

        return null;
      })
      .filter(Boolean) as Record<string, string | undefined>[];

    if (mappedExcelData.length > 0) {
      const batchSize = 500;
      const totalRows = mappedExcelData.length;
      let processedCount = 0;

      while (processedCount < totalRows) {
        const endIndex = processedCount + batchSize;
        const batchData = mappedExcelData.slice(processedCount, endIndex);

        const bulkInsertDataPromises = batchData.map(async (csvRow) => {
          if (!Utils.isEmptyObject(csvRow)) {
            const newRow: NewRow = {
              batchId: data.batchId,
              ...(csvRow as CredilioGildMisRowPayloadType),
            };

            try {
              if (newRow.contactNumber) {
                newRow.contactNumber = newRow.contactNumber.toString().slice(-10);
              }
              newRow.creditLimitRange?.toString();
              newRow.totalOutstandingRange?.toString();
              newRow.atmAmountInCurrentMonthRange?.toString();
              newRow.atmAmountInPreviousMonthRange?.toString();
              newRow.creditAmountInCurrentMonthRange?.toString();
              newRow.creditAmountInPreviousMonthRange?.toString();
              newRow.ecomPosAmountInCurrentMonthRange?.toString();
              newRow.ecomPosAmountInPreviousMonthRange?.toString();
              newRow.transactionAmountInCurrentMonthRange?.toString();
              newRow.transactionAmountInPreviousMonthRange?.toString();

              await validator.validate(new CredilioGildMisCreateValidator(newRow));
              totalCount++;
              newRow.isValid = true;
              newRow.errorDetails = 'Uploaded';
              return newRow;
            } catch (error) {
              const errorFields = Object.keys(error.messages);
              newRow.errorDetails = `Invalid ${errorFields.join(', ')}`;
              newRow.error = true;
              errorCount++;
              totalCount++;
              return newRow;
            }
          }
          return {};
        });
        const bulkInsertData = await Promise.all(bulkInsertDataPromises);

        const phoneNumberRegex = /^[0-9]{10,12}$/;
        const queryPairs = batchData
          .map((row) => ({
            reportDate: row.reportDate,
            contactNumber: row.contactNumber,
          }))
          .filter((row) => {
            return row.reportDate && row.contactNumber && phoneNumberRegex.test(row.contactNumber);
          });

        if (queryPairs.length > 0) {
          const formattedQueryPairs = queryPairs
            .map((pair) => `('${pair.reportDate}', '${pair.contactNumber}')`)
            .join(', ');

          try {
            const existingRows = await CredilioGildMis.query().whereRaw(
              `(${CredilioGildMis.queryColumn('reportDate')}, ${CredilioGildMis.queryColumn(
                'contactNumber',
              )}) IN (${formattedQueryPairs})`,
            );
            if (existingRows.length > 0) {
              const existingIds = existingRows.map((row) => row.id);
              await CredilioGildMis.query().whereIn('id', existingIds).update({ isValid: false });
            }
          } catch (error) {}
        }

        await CredilioGildMis.createMany(bulkInsertData);

        processedCount += batchSize;
      }
    }

    await BatchUpdate.validateUpdate(data.batchId, {
      totalCount,
      errorCount,
    });

    return totalCount > 0;
  }

  private extractExcelData<T extends Record<string, Primitive>>(sheet: ExcelJS.Worksheet): T[] {
    const excelData: T[] = [];

    const headerRow = sheet.getRow(1);
    const headerColumns = headerRow.values as ExcelHeaders;

    for (let rowIndex = 2; rowIndex <= sheet.rowCount; rowIndex++) {
      const rowData = sheet.getRow(rowIndex).values as Primitive[];
      const mappedData = this.mapData<T>(headerColumns, rowData);

      if (mappedData) {
        excelData.push(mappedData);
      }
    }

    return excelData;
  }

  private mapData<T extends Record<string, Primitive>>(headerColumns: ExcelHeaders, rowData: Primitive[]): T | null {
    const mappedData = {} as T;

    for (let columnIndex = 0; columnIndex < headerColumns.length; columnIndex++) {
      const header = headerColumns[columnIndex];
      const value = rowData[columnIndex];
      (mappedData as Record<string, Primitive>)[header] = value as Primitive;
    }
    return mappedData;
  }

  public async getCsvDocument(batchId: number): Promise<string> {
    const rows = await CredilioGildMis.query().where({ batchId }).orderBy('createdAt');
    const data = this.processRows(rows);
    const fields = data.length
      ? Object.keys(data[0])
      : [
          'Tenant',
          'Report_Date',
          'Contact_No',
          'Creditlimit_Range',
          'Gender',
          'Zip',
          'Marital_Status',
          'Age_Bucket',
          'Topup_Fd_Count',
          'Topup_Fd_Count_In_Curr_Mnth',
          'Card_Issue_Date',
          'Status_Change_Date',
          'Bill_Generated_Date',
          'Physical_Card',
          'Virtual_Card',
          'Active_Card',
          'Closed',
          'Replaced',
          'First_Tran_Done',
          'Tran_Done_In_Curr_Mnth',
          'Tran_Amt_In_Curr_Mnth_Range',
          'Atm_Amt_In_Curr_Mnth_Range',
          'Atm_Cnt_In_Curr_Mnth',
          'Ecom/Pos_Amt_In_Curr_Mnth_Range',
          'Ecom/Pos_Cnt_In_Curr_Mnth',
          'Cr_Amt_In_Curr_Mnth_Range',
          'Tran_Done_In_Prev_Mnth',
          'Tran_Amt_In_Prev_Mnth_Range',
          'Atm_Amt_In_Prev_Mnth_Range',
          'Atm_Cnt_In_Prev_Mnth',
          'Ecom/Pos_Amt_In_Prev_Mnth_Range',
          'Ecom/Pos_Cnt_In_Prev_Mnth',
          'Cr_Amt_In_Prev_Mnth_Range',
          'Total_Outstanding_Range',
          'Pending_Amt_Status',
          'Dpd',
          'Valid',
          'Response',
        ];
    return Utils.jsonToCsv<CredilioGildMisExportType>(fields, data);
  }

  private processRows(data: CredilioGildMis[]): CredilioGildMisExportType[] {
    return data.map((obj) => ({
      Tenant: obj.tenant,
      Report_Date: obj.reportDate,
      Contact_No: obj.contactNumber,
      Creditlimit_Range: obj.creditLimitRange,
      Gender: obj.gender,
      Zip: obj.pincode,
      Marital_Status: obj.maritalStatus,
      Age_Bucket: obj.ageBucket,
      Topup_Fd_Count: obj.topUpFdCount,
      Topup_Fd_Count_In_Curr_Mnth: obj.topUpFdCountInCurrentMonth,
      Card_Issue_Date: obj.cardIssueDate,
      Status_Change_Date: obj.statusChangeDate,
      Bill_Generated_Date: obj.billGeneratedDate,
      Physical_Card: obj.physicalCard,
      Virtual_Card: obj.virtualCard,
      Active_Card: obj.activeCard,
      Closed: obj.closed,
      Replaced: obj.replaced,
      First_Tran_Done: obj.firstTransactionDone,
      Tran_Done_In_Curr_Mnth: obj.transactionDoneInCurrentMonth,
      Tran_Amt_In_Curr_Mnth_Range: obj.transactionAmountInCurrentMonthRange,
      Atm_Amt_In_Curr_Mnth_Range: obj.atmAmountInCurrentMonthRange,
      Atm_Cnt_In_Curr_Mnth: obj.atmCountInCurrentMonth,
      'Ecom/Pos_Amt_In_Curr_Mnth_Range': obj.ecomPosAmountInCurrentMonthRange,
      'Ecom/Pos_Cnt_In_Curr_Mnth': obj.ecomPosCountInCurrentMonth,
      Cr_Amt_In_Curr_Mnth_Range: obj.creditAmountInCurrentMonthRange,
      Tran_Done_In_Prev_Mnth: obj.transactionDoneInPreviousMonth,
      Tran_Amt_In_Prev_Mnth_Range: obj.transactionAmountInPreviousMonthRange,
      Atm_Amt_In_Prev_Mnth_Range: obj.atmAmountInPreviousMonthRange,
      Atm_Cnt_In_Prev_Mnth: obj.atmCountInPreviousMonth,
      'Ecom/Pos_Amt_In_Prev_Mnth_Range': obj.ecomPosAmountInPreviousMonthRange,
      'Ecom/Pos_Cnt_In_Prev_Mnth': obj.ecomPosCountInPrevMonth,
      Cr_Amt_In_Prev_Mnth_Range: obj.creditAmountInPreviousMonthRange,
      Total_Outstanding_Range: obj.totalOutstandingRange,
      Pending_Amt_Status: obj.pendingAmountStatus,
      Dpd: obj.daysPastDue,
      Valid: obj.isValid,
      Response: obj.errorDetails,
    }));
  }

  public calculateLimitUtilized({
    creditLimitRange,
    tranAmtInCurrMnthRange,
  }: {
    creditLimitRange: string;
    tranAmtInCurrMnthRange: string;
  }): number {
    const creditLimit = this.calculateCreditLimit(this.parseRange(creditLimitRange));
    const avgTranAmtInCurrMnthRange = this.calculateAverage(this.parseRange(tranAmtInCurrMnthRange));
    return Math.round((avgTranAmtInCurrMnthRange / creditLimit) * 100);
  }

  private parseRange(rangeStr: string): number[] {
    if (rangeStr === '0') {
      return [0, 0];
    }

    return rangeStr.split('-').map((str) => {
      const cleanedStr = str.replace(/[k,]/g, '');
      return parseFloat(cleanedStr) * (str.includes('k') ? 1000 : 1);
    });
  }

  private calculateAverage([min, max]: number[]): number {
    return (min + max) / 2;
  }

  private calculateCreditLimit(range: Array<number>): number {
    const [min, max] = range;

    if (max <= 5000) {
      return 4500;
    }
    if (max <= 9999) {
      return 9000;
    }
    if (min > 20000 && max <= 24999) {
      return 22500;
    }
    if (min > 45000 && max <= 49999) {
      return 45000;
    }

    return this.calculateAverage([min, max]);
  }
}

export default new LenderMisBatchUpdateRowService();
