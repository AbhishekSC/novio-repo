import { LenderEnum } from 'Contracts/enums/Lender';
import ExcelJS from 'exceljs';

export type ExcelDataOptions = {
  lenderId: LenderEnum;
  filePath: string;
  batchId: number;
};

export type BaseLenderMisProcessType = typeof BaseLenderMisProcess;

export abstract class BaseLenderMisProcess {
  public abstract validateHeaders(sheet: ExcelJS.Worksheet): boolean;
  public abstract getConstants(): {
    headers: Record<string, string>;
    batchSize: number;
  };
}
