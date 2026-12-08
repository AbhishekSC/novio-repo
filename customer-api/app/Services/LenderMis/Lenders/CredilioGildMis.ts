import { BaseLenderMisProcess } from '../BaseLenderMisProcess';
import ExcelJS from 'exceljs';

export type CredilioGildMisExportType = {
  Tenant: string;
  Report_Date: string;
  Contact_No: string;
  Creditlimit_Range: string;
  Gender: string;
  Zip: string;
  Marital_Status: string;
  Age_Bucket: string;
  Topup_Fd_Count: string;
  Topup_Fd_Count_In_Curr_Mnth: string;
  Card_Issue_Date: string;
  Status_Change_Date: string;
  Bill_Generated_Date: string;
  Physical_Card: string;
  Virtual_Card: string;
  Active_Card: string;
  Closed: string;
  Replaced: string;
  First_Tran_Done: string;
  Tran_Done_In_Curr_Mnth: string;
  Tran_Amt_In_Curr_Mnth_Range: string;
  Atm_Amt_In_Curr_Mnth_Range: string;
  Atm_Cnt_In_Curr_Mnth: string;
  'Ecom/Pos_Amt_In_Curr_Mnth_Range': string;
  'Ecom/Pos_Cnt_In_Curr_Mnth': string;
  Cr_Amt_In_Curr_Mnth_Range: string;
  Tran_Done_In_Prev_Mnth: string;
  Tran_Amt_In_Prev_Mnth_Range: string;
  Atm_Amt_In_Prev_Mnth_Range: string;
  Atm_Cnt_In_Prev_Mnth: string;
  'Ecom/Pos_Amt_In_Prev_Mnth_Range': string;
  'Ecom/Pos_Cnt_In_Prev_Mnth': string;
  Cr_Amt_In_Prev_Mnth_Range: string;
  Total_Outstanding_Range: string;
  Pending_Amt_Status: string;
  Dpd: string;
};

export type CredilioGildMisRowPayloadType = {
  tenant: string;
  reportDate: string;
  contactNumber: string;
  creditLimitRange: string;
  gender: string;
  pincode: string;
  maritalStatus: string;
  ageBucket: string;
  topUpFdCount: string;
  topUpFdCountInCurrentMonth: string;
  cardIssueDate: string;
  statusChangeDate: string;
  billGeneratedDate: string;
  physicalCard: string;
  virtualCard: string;
  activeCard: string;
  closed: string;
  replaced: string;
  firstTransactionDone: string;
  transactionDoneInCurrentMonth: string;
  transactionAmountInCurrentMonthRange: string;
  atmAmountInCurrentMonthRange: string;
  atmCountInCurrentMonth: string;
  ecomPosAmountInCurrentMonthRange: string;
  ecomPosCountInCurrentMonth: string;
  creditAmountInCurrentMonthRange: string;
  transactionDoneInPreviousMonth: string;
  transactionAmountInPreviousMonthRange: string;
  atmAmountInPreviousMonthRange: string;
  atmCountInPreviousMonth: string;
  ecomPosAmountInPreviousMonthRange: string;
  ecomPosCountInPrevMonth: string;
  creditAmountInPreviousMonthRange: string;
  totalOutstandingRange: string;
  pendingAmountStatus: string;
  daysPastDue: string;
};

export interface LenderMisConstants<T = Record<string, string>> {
  headers: T;
  batchSize: number;
}

export class CredilioGildMis extends BaseLenderMisProcess {
  public static readonly BATCH_SIZE = 1000;

  public static readonly EXPECTED_HEADERS = {
    tenant: 'Tenant',
    reportDate: 'Report_Date',
    contactNumber: 'Contact_No',
    creditLimitRange: 'Creditlimit_Range',
    gender: 'Gender',
    pincode: 'Zip',
    maritalStatus: 'Marital_Status',
    ageBucket: 'Age_Bucket',
    topUpFdCount: 'Topup_Fd_Count',
    topUpFdCountInCurrentMonth: 'Topup_Fd_Count_In_Curr_Mnth',
    cardIssueDate: 'Card_Issue_Date',
    statusChangeDate: 'Status_Change_Date',
    billGeneratedDate: 'Bill_Generated_Date',
    physicalCard: 'Physical_Card',
    virtualCard: 'Virtual_Card',
    activeCard: 'Active_Card',
    closed: 'Closed',
    replaced: 'Replaced',
    firstTransactionDone: 'First_Tran_Done',
    transactionDoneInCurrentMonth: 'Tran_Done_In_Curr_Mnth',
    transactionAmountInCurrentMonthRange: 'Tran_Amt_In_Curr_Mnth_Range',
    atmAmountInCurrentMonthRange: 'Atm_Amt_In_Curr_Mnth_Range',
    atmCountInCurrentMonth: 'Atm_Cnt_In_Curr_Mnth',
    ecomPosAmountInCurrentMonthRange: 'Ecom/Pos_Amt_In_Curr_Mnth_Range',
    ecomPosCountInCurrentMonth: 'Ecom/Pos_Cnt_In_Curr_Mnth',
    creditAmountInCurrentMonthRange: 'Cr_Amt_In_Curr_Mnth_Range',
    transactionDoneInPreviousMonth: 'Tran_Done_In_Prev_Mnth',
    transactionAmountInPreviousMonthRange: 'Tran_Amt_In_Prev_Mnth_Range',
    atmAmountInPreviousMonthRange: 'Atm_Amt_In_Prev_Mnth_Range',
    atmCountInPreviousMonth: 'Atm_Cnt_In_Prev_Mnth',
    ecomPosAmountInPreviousMonthRange: 'Ecom/Pos_Amt_In_Prev_Mnth_Range',
    ecomPosCountInPrevMonth: 'Ecom/Pos_Cnt_In_Prev_Mnth',
    creditAmountInPreviousMonthRange: 'Cr_Amt_In_Prev_Mnth_Range',
    totalOutstandingRange: 'Total_Outstanding_Range',
    pendingAmountStatus: 'Pending_Amt_Status',
    daysPastDue: 'Dpd',
  };

  public getConstants(): LenderMisConstants<typeof CredilioGildMis.EXPECTED_HEADERS> {
    return {
      headers: CredilioGildMis.EXPECTED_HEADERS,
      batchSize: CredilioGildMis.BATCH_SIZE,
    };
  }

  public validateHeaders(sheet: ExcelJS.Worksheet): boolean {
    const expectedColumns = Object.values(CredilioGildMis.EXPECTED_HEADERS);
    const headerRow = sheet.getRow(1);

    const columnNames: string[] = [];

    headerRow.eachCell((cell) => {
      const columnName = String(cell.text).trim();

      if (!columnName) {
        throw { message: `Column ${columnName} not found` };
      }

      if (columnNames.includes(columnName)) {
        throw { message: `Duplicate column name found: ${columnName}` };
      }

      columnNames.push(columnName);
    });

    for (const columnName of expectedColumns) {
      let columnFound = false;
      const trimmedColumnName = String(columnName).trim();

      headerRow.eachCell((cell) => {
        if (cell.value === trimmedColumnName) {
          columnFound = true;
        }
      });

      if (!columnFound) {
        return false;
      }
    }

    return true;
  }
}

export default CredilioGildMis;
