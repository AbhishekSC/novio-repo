import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CustomerNovioScorePlan from 'App/Models/CustomerNovioScorePlan';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import YesBankCustomerDetail from 'App/Models/YesBankCustomerDetail';
import Customer from 'App/Models/Customer';
import BureauReport from 'App/Models/BureauReport';

export default class AddIndexesForBureauReportRefresh extends BaseSchema {
  public async up(): Promise<void> {
    // Index on CustomerNovioScorePlan for active status lookups
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_customer_novio_score_plans_customer_id_status 
        ON ${CustomerNovioScorePlan.table}(${CustomerNovioScorePlan.columnName(
          'customerId',
        )}, ${CustomerNovioScorePlan.columnName('status')}) 
        WHERE ${CustomerNovioScorePlan.columnName('status')} = 'ACTIVE'
    `);

    // Index on CustomerNovioScorePlan start date
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_customer_novio_score_plans_start_date 
        ON ${CustomerNovioScorePlan.table}(${CustomerNovioScorePlan.columnName('startDate')})
    `);

    // Index on SbmCustomerDetail for card issued lookups
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_sbm_customer_details_customer_id_card_issued 
        ON ${SbmCustomerDetail.table}(${SbmCustomerDetail.columnName('customerId')}) 
        WHERE ${SbmCustomerDetail.columnName('cardIssued')} = true
    `);

    // Index on DcbCustomerDetail for card issued lookups
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_dcb_customer_details_customer_id_card_issued 
        ON ${DcbCustomerDetail.table}(${DcbCustomerDetail.columnName('customerId')}) 
        WHERE ${DcbCustomerDetail.columnName('cardIssued')} = true
    `);

    // Index on YesBankCustomerDetail for card issued lookups
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_yes_bank_customer_details_customer_id_card_issued 
        ON ${YesBankCustomerDetail.table}(${YesBankCustomerDetail.columnName('customerId')}) 
        WHERE ${YesBankCustomerDetail.columnName('isCardIssued')} = true
    `);

    // Index on Customer for first Novio score interaction
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_customers_first_novio_score_interaction_at 
        ON ${Customer.table}(${Customer.columnName('firstNovioScoreInteractionAt')})
    `);

    // Index on BureauReport refresh date (if not already exists)
    this.schema.raw(`
      CREATE INDEX IF NOT EXISTS idx_bureau_reports_refresh_date 
        ON ${BureauReport.table}(${BureauReport.columnName('refreshDate')})
    `);
  }

  public async down(): Promise<void> {
    this.schema.raw('DROP INDEX IF EXISTS idx_customer_novio_score_plans_customer_id_status');
    this.schema.raw('DROP INDEX IF EXISTS idx_customer_novio_score_plans_start_date');
    this.schema.raw('DROP INDEX IF EXISTS idx_sbm_customer_details_customer_id_card_issued');
    this.schema.raw('DROP INDEX IF EXISTS idx_dcb_customer_details_customer_id_card_issued');
    this.schema.raw('DROP INDEX IF EXISTS idx_yes_bank_customer_details_customer_id_card_issued');
    this.schema.raw('DROP INDEX IF EXISTS idx_customers_first_novio_score_interaction_at');
    this.schema.raw('DROP INDEX IF EXISTS idx_bureau_reports_refresh_date');
  }
}
