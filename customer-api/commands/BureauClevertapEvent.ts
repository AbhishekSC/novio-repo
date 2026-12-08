import { BaseCommand } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { Kernel } from '@adonisjs/ace';
import Customer from 'App/Models/Customer';
import Utils from 'App/Utils/Utils';
import { flags } from '@adonisjs/ace';
import { CountType } from 'Contracts/types/Core';
import CleverTap from 'App/Libraries/CleverTap';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { CustomerStatusEnum } from 'Contracts/enums/Customer';
import BureauReport from 'App/Models/BureauReport';
import Mobile from 'App/Models/Mobile';
import BureauReportService from 'App/Services/BureauReportService';
import { BureauRatingEnum, BureauReportTypeEnum } from 'Contracts/enums/Bureau';
import { DateTime } from 'luxon';
import _ from 'lodash';

type CleverTapProfile = {
  identity: string;
  profileData: Record<string, unknown>;
};

export default class BureauClevertapEvent extends BaseCommand {
  public static commandName = 'bureau:clevertap-event';

  public static description = 'Fetch bureau reports for active customers and trigger CleverTap bulk profile update';

  @flags.number({ description: 'Manually change the batch size of customers to process' })
  public batchSize: number;

  @flags.string({ description: 'From Date :: where Customer purchased Value Pack' })
  public from: string;

  @flags.string({ description: 'To Date :: where Customer purchased Value Pack' })
  public to: string;

  @flags.number({ description: 'Customer ID to process a specific customer' })
  public customerId: number;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    this.logger.info('Starting bureau report fetch and CleverTap bulk update');

    let fromDate = DateTime.now().minus({ months: 6 }).startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    let toDate = DateTime.now().endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    if (this.from) {
      const parsed = DateTime.fromFormat(this.from, 'yyyy-MM-dd');
      if (!parsed.isValid) {
        throw new Error(`Invalid --from date. Expected format: yyyy-MM-dd`);
      }
      fromDate = parsed.startOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }
    if (this.to) {
      const parsed = DateTime.fromFormat(this.to, 'yyyy-MM-dd');
      if (!parsed.isValid) {
        throw new Error(`Invalid --to date. Expected format: yyyy-MM-dd`);
      }
      toDate = parsed.endOf('day').toFormat('yyyy-MM-dd HH:mm:ss');
    }

    try {
      await this.processBureauClevertapBulkUpdate(fromDate, toDate);
      this.logger.info('Successfully completed bureau CleverTap bulk update');
    } catch (error) {
      this.logger.error(`Failed to complete bureau CleverTap bulk update. Error: ${error}`);
      process.exit(1);
    }
  }

  private async processBureauClevertapBulkUpdate(fromDate: string, toDate: string): Promise<void> {
    try {
      const batchSize = this.batchSize ?? 500;
      const [{ count }] = await BureauReport.query()
        .innerJoin(Customer.table, BureauReport.queryColumn('customerId'), Customer.queryColumn('id'))
        .pojo<CountType>()
        .count('*')
        .where(Customer.queryColumn('status'), CustomerStatusEnum.APPROVED)
        .where((builder) => {
          builder
            .whereBetween(BureauReport.queryColumn('createdAt'), [fromDate, toDate])
            .orWhereBetween(BureauReport.queryColumn('refreshDate'), [fromDate, toDate]);
        })
        .if(this.customerId, (query) => {
          query.where(BureauReport.queryColumn('customerId'), this.customerId);
        });

      const totalBatches = Math.ceil(count / batchSize);
      this.logger.info(`Total customers: ${count} | Batch size: ${batchSize} | Total batches: ${totalBatches}`);

      for (let batch = 0; batch < totalBatches; batch++) {
        try {
          const customerIdRows = await BureauReport.query()
            .select(Customer.queryColumn('id'))
            .innerJoin(Customer.table, BureauReport.queryColumn('customerId'), Customer.queryColumn('id'))
            .where(Customer.queryColumn('status'), CustomerStatusEnum.APPROVED)
            .where((builder) => {
              builder
                .whereBetween(BureauReport.queryColumn('refreshDate'), [fromDate, toDate])
                .orWhereBetween(BureauReport.queryColumn('createdAt'), [fromDate, toDate]);
            })
            .if(this.customerId, (query) => {
              query.where(BureauReport.queryColumn('customerId'), this.customerId);
            })
            .offset(batch * batchSize)
            .limit(batchSize)
            .pojo<{ id: number }>();

          const customerIds = customerIdRows.map((row) => row.id);

          if (customerIds.length === 0) {
            continue;
          }

          const [bureauReports, customers, mobiles] = await Promise.all([
            BureauReport.query().whereIn('customer_id', customerIds),
            Customer.query().whereIn('id', customerIds),
            Mobile.query().whereIn('customer_id', customerIds),
          ]);

          const bureauReportMap = new Map(bureauReports.map((r) => [r.customerId, r]));
          const customerMap = new Map(customers.map((c) => [c.id, c]));
          const mobileMap = new Map(mobiles.map((m) => [m.customerId, m]));

          const profiles: CleverTapProfile[] = [];

          for (const customerId of customerIds) {
            try {
              const customer = customerMap.get(customerId);
              const mobile = mobileMap.get(customerId);
              const bureauReport = bureauReportMap.get(customerId);

              if (!customer || !mobile) {
                this.logger.warning(`Skipping customer ${customerId}: missing customer or mobile record`);
                continue;
              }

              let profilePayload: Record<string, unknown> = {
                bureau_on_time_payment: 'NA',
                bureau_credit_utilization: 'NA',
                bureau_credit_age: 'NA',
                bureau_total_accounts: 'NA',
                bureau_credit_enquiries: 'NA',
                bureau_last_updated_date: 'NA',
                bureau_rating: bureauReport?.type === BureauReportTypeEnum.NTC ? BureauRatingEnum.NEW_TO_CREDIT : 'NA',
                bureau_score: 'NA',
                bureau_cc_count: 0,
                bureau_loan_count: 0,
                bureau_cc_accounts: { $add: [] },
                bureau_loan_accounts_types: { $add: [] },
              };

              if (bureauReport?.report) {
                const onTimePayment = BureauReportService.getOnTimePaymentPercent(bureauReport.report);
                const creditUtilization = BureauReportService.calculateCreditCardUtilizationPercent(
                  bureauReport.report,
                );
                const creditAge = BureauReportService.getCreditAge(bureauReport.report);
                const totalAccounts = BureauReportService.getAccountCount(bureauReport.report);
                const creditEnquiries = BureauReportService.getCreditEnquires(bureauReport.report, 30);
                const { ccCount, loanCount, ccAccounts, loanAccountTypes } = BureauReportService.getBureauAccountsData(
                  bureauReport.report,
                );

                profilePayload = Object.assign(profilePayload, {
                  bureau_on_time_payment: onTimePayment.value,
                  bureau_credit_utilization: creditUtilization.value,
                  bureau_credit_age: creditAge.value,
                  bureau_total_accounts: totalAccounts.value,
                  bureau_credit_enquiries: creditEnquiries.value,
                  bureau_last_updated_date: bureauReport.report.lastUpdatedDate,
                  bureau_rating: bureauReport.report?.rating,
                  bureau_score: bureauReport.report?.score,
                  bureau_cc_count: ccCount,
                  bureau_loan_count: loanCount,
                  bureau_cc_accounts: ccAccounts.length > 0 ? { $add: ccAccounts } : { $add: [] },
                  bureau_loan_accounts_types: loanAccountTypes.length > 0 ? { $add: loanAccountTypes } : { $add: [] },
                });
              }

              profiles.push({
                identity: `${customer.code}`,
                profileData: {
                  Phone: `+91${mobile.mobile}`,
                  Name: _.startCase(_.lowerCase(customer.fullName)),
                  first_name: _.startCase(_.lowerCase(customer.firstName || '')),
                  last_name: _.startCase(_.lowerCase(customer.lastName || '')),
                  ...profilePayload,
                },
              });
            } catch (error) {
              this.logger.error(`Failed to build profile for customer ${customerId}. Error: ${error}`);
            }
          }

          if (profiles.length > 0) {
            await CleverTap.uploadProfileBulk({
              payload: { profiles },
              eventName: CleverTapEventEnum.CT_BULK_BUREAU_UPDATE,
            });
          }

          const processed = Math.min((batch + 1) * batchSize, count);
          this.logger.logUpdate(
            `Batch ${batch + 1}/${totalBatches}: ${Utils.getProgressBar(processed, count)} (${
              profiles.length
            } profiles uploaded)`,
          );
        } catch (error) {
          this.logger.error(`Failed to process batch ${batch + 1}. Error: ${error}`);
        }
      }
    } catch (error) {
      this.logger.error('Error during bureau CleverTap bulk update');
      throw error;
    }
  }
}
