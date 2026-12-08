import fs from 'fs';
import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import csvParser from 'csv-parser';
import CustomerService from 'App/Services/CustomerService';
import SpendVoucherService from 'App/Services/SpendVoucherService';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';

type SpendVoucherReassignRowType = {
  customerCode: string;
  totalMonths: number;
  startDate?: string;
};

export default class SpendVoucherReassign extends BaseCommand {
  public static commandName = 'spend-voucher:reassign';

  public static description =
    'Correct spend voucher assignments for specific customers whose original tier/duration was wrong. ' +
    'Takes either --file (CSV with columns customerCode,totalMonths,startDate) or a single ' +
    '--customerCode/--totalMonths/--startDate. Cancels the existing LOCKED/NOT_QUALIFIED assignment (history ' +
    'preserved, never deleted) and creates a fresh one for the given totalMonths tier, anchored on startDate — ' +
    'if startDate is omitted, the earliest startDate among the existing rows is reused. A QUALIFIED or CLAIMED ' +
    'voucher whose month index still fits the corrected totalMonths is relabeled in place (its earned/redeemed ' +
    "value doesn't change); if it exceeds the corrected totalMonths, the whole customer is skipped and " +
    'reported — that already-earned or already-redeemed entitlement needs a manual write-off/claw-back ' +
    'decision, not a data fix.';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({
    description: 'Path to a CSV file with columns: customerCode,totalMonths,startDate (startDate optional)',
  })
  public file: string;

  @flags.string({ description: 'Run reassignment for a single customer code (use with --totalMonths)' })
  public customerCode: string;

  @flags.number({
    description: 'Corrected number of months (maps to the FUEL voucher master tier) for the single --customerCode run',
  })
  public totalMonths: number;

  @flags.string({
    description:
      'Start date in yyyy-MM-dd format for the single --customerCode run. If omitted, reuses the earliest startDate among the existing vouchers.',
  })
  public startDate: string;

  @flags.boolean({ description: 'Validate and log the planned changes without writing to the database' })
  public dryRun: boolean;

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED');

    if (!this.file && !this.customerCode) {
      this.logger.error(
        'Either --file (CSV with columns customerCode,totalMonths,startDate) or --customerCode/--totalMonths is required',
      );
      process.exitCode = 1;
      return;
    }

    if (this.file && this.customerCode) {
      this.logger.error('Pass either --file or --customerCode, not both');
      process.exitCode = 1;
      return;
    }

    try {
      const rows = this.file ? await this.readRows(this.file) : [this.buildSingleRowFromFlags()];
      const source = this.file ? this.file : `customerCode ${this.customerCode}`;
      this.logger.info(`Loaded ${rows.length} row(s) from ${source}${this.dryRun ? ' (dry run)' : ''}`);

      let successCount = 0;
      let skippedOverEntitledCount = 0;
      let failureCount = 0;

      for (const row of rows) {
        try {
          const customer = await CustomerService.getCustomerByCode(row.customerCode);

          if (!customer) {
            failureCount++;
            this.logger.error(`Failed for customerCode ${row.customerCode}: no customer found with this code`);
            continue;
          }

          if (this.dryRun) {
            this.logger.info(
              `[dry-run] Would reassign customerCode ${row.customerCode} (customerId ${customer.id}) to totalMonths ${
                row.totalMonths
              } anchored on ${row.startDate ?? '<earliest existing voucher startDate>'}`,
            );
            successCount++;
            continue;
          }

          const result = await SpendVoucherService.reassignSpendVoucherForCustomer({
            customerId: customer.id,
            totalMonths: row.totalMonths,
            startDate: row.startDate,
          });

          successCount++;
          this.logger.info(
            `Reassigned customerCode ${row.customerCode}: cancelled voucher ids [${result.cancelledVoucherIds.join(
              ', ',
            )}], relabeled voucher ids [${result.relabeledVoucherIds.join(', ')}], created ${
              result.createdCount
            } new row(s)`,
          );
        } catch (error) {
          const code = (error as { code?: string })?.code;

          if (
            code === 'E_SPEND_VOUCHER_OVER_ENTITLED_ALREADY_CLAIMED' ||
            code === 'E_SPEND_VOUCHER_OVER_ENTITLED_ALREADY_QUALIFIED'
          ) {
            skippedOverEntitledCount++;
            this.logger.warning(
              `Skipped customerCode ${row.customerCode}: already ${
                code === 'E_SPEND_VOUCHER_OVER_ENTITLED_ALREADY_CLAIMED' ? 'claimed' : 'qualified for'
              } a fuel voucher beyond the corrected totalMonths — needs a manual write-off/claw-back decision (${Utils.getErrorDetails(
                error,
              )})`,
            );
            continue;
          }

          failureCount++;
          this.logger.error(`Failed for customerCode ${row.customerCode}: ${Utils.getErrorDetails(error)}`);
        }
      }

      this.logger.info(`Successful reassignments: ${successCount}`);
      this.logger.info(
        `Skipped (already qualified/claimed beyond corrected entitlement, needs manual review): ${skippedOverEntitledCount}`,
      );
      this.logger.info(`Failed reassignments: ${failureCount}`);
    } catch (error) {
      this.logger.error(`Error in spend-voucher:reassign: ${Utils.getErrorDetails(error)}`);
      process.exitCode = 1;
    } finally {
      this.logger.info('PROCESS STOPPED');
    }
  }

  private buildSingleRowFromFlags(): SpendVoucherReassignRowType {
    if (!this.totalMonths) {
      throw new Error('--totalMonths is required when --customerCode is used');
    }

    if (this.startDate) {
      const parsedStartDate = DateTime.fromFormat(this.startDate, 'yyyy-MM-dd');

      if (!parsedStartDate.isValid) {
        throw new Error(`--startDate must be in yyyy-MM-dd format, got: ${this.startDate}`);
      }
    }

    return { customerCode: this.customerCode, totalMonths: this.totalMonths, startDate: this.startDate || undefined };
  }

  private async readRows(filePath: string): Promise<SpendVoucherReassignRowType[]> {
    if (!fs.existsSync(filePath)) {
      throw new Error(`CSV file not found: ${filePath}`);
    }

    const result: SpendVoucherReassignRowType[] = [];
    let rowNumber = 1;

    return new Promise((resolve, reject) => {
      fs.createReadStream(filePath, 'utf-8')
        .pipe(csvParser())
        .on('data', (rawRow: Record<string, string>) => {
          rowNumber += 1;

          const customerCode = (rawRow.customerCode ?? '').trim();
          const totalMonths = Number(rawRow.totalMonths);
          const startDate = (rawRow.startDate ?? '').trim();
          const parsedStartDate = startDate ? DateTime.fromFormat(startDate, 'yyyy-MM-dd') : null;

          if (!customerCode || !Number.isFinite(totalMonths) || (startDate && !parsedStartDate?.isValid)) {
            reject(
              new Error(
                `Row ${rowNumber}: invalid data (customerCode=${rawRow.customerCode}, totalMonths=${rawRow.totalMonths}, startDate=${rawRow.startDate}). startDate, if given, must be in yyyy-MM-dd format.`,
              ),
            );
            return;
          }

          result.push({ customerCode, totalMonths, startDate: startDate || undefined });
        })
        .on('end', () => resolve(result))
        .on('error', (error) => reject(error));
    });
  }
}
