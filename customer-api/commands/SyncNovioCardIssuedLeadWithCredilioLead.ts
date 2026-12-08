import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import CredilioApiService from 'App/Libraries/CredilioApi';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import DcbCustomerDetail from 'App/Models/DcbCustomerDetail';
import { DateTime } from 'luxon';

interface LenderLead {
  customerId: number;
  credilioLeadId: number;
  cardIssuedDate: DateTime | Date | string | null;
  subStatus: string | null;
}

export default class SyncNovioCardIssuedLeadWithCredilioLead extends BaseCommand {
  public static commandName = 'sync:novio-card-issued-lead-with-credilio-lead';

  public static description = '';

  @flags.string({ description: 'Start date (yyyy-MM-dd)' })
  public from: string;

  @flags.string({ description: 'End date (yyyy-MM-dd)' })
  public to: string;

  @flags.numArray({ description: 'Specific credilio lead IDs to process (comma separated)' })
  public leadids: number[];

  @flags.string({
    description: 'Lender to process: sbm or dcb (optional, but if lead IDs are provided, this is required)',
  })
  public lender: string;

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  private toIsoString(date: DateTime | Date | string | null): string | undefined {
    if (!date) {
      return undefined;
    }
    if (date instanceof DateTime) {
      return date.toISO() ?? undefined;
    }
    if (date instanceof Date) {
      return DateTime.fromJSDate(date).toISO() ?? undefined;
    }
    return date;
  }

  public async processSbmLeads(fromDate: string, toDate: string, leadIds?: number[]): Promise<void> {
    this.logger.info('Processing SBM leads...');
    const query = SbmCustomerDetail.query()
      .select('customerId', 'credilioLeadId', 'cardIssuedDate', 'subStatus')
      .where('cardIssued', true)
      .whereNotNull('credilioLeadId')
      .where('credilioLeadId', '>', 0);

    if (leadIds?.length) {
      query.whereIn('credilioLeadId', leadIds);
    } else {
      query.whereBetween('cardIssuedDate', [fromDate, toDate]);
    }

    const leads = await (query as unknown as Promise<LenderLead[]>);

    this.logger.info(`Found ${leads.length} SBM leads with card issued`);
    if (!leads.length) {
      this.logger.info('No SBM leads found to sync');
      return;
    }

    const credilioLeadIds = leads.map((lead) => lead.credilioLeadId);
    const response = await CredilioApiService.credilioLeadCardIssuedStatus(credilioLeadIds);
    if (!response.success || !response.data) {
      this.logger.error(`Failed to fetch pending lead IDs for SBM: ${response.message}`);
      return;
    }

    const pendingLeadIdSet = new Set(response.data);
    const pendingLeads = leads.filter((lead) => pendingLeadIdSet.has(lead.credilioLeadId));
    this.logger.info(`Found ${pendingLeads.length} pending SBM leads to sync`);

    for (const lead of pendingLeads) {
      await CredilioApiService.updateSbmApplicationStatus(lead.customerId, lead.credilioLeadId, {
        current: CredilioGildStatusEnum.CARD_ISSUED,
        canUpdateLeadStatus: true,
        spenseCreatedAt: this.toIsoString(lead.cardIssuedDate),
        subStatus: 'Card issued successfully',
      });
    }
  }

  public async processDcbLeads(fromDate: string, toDate: string, leadIds?: number[]): Promise<void> {
    this.logger.info('Processing DCB leads...');
    const query = DcbCustomerDetail.query()
      .select('customerId', 'credilioLeadId', 'cardIssuedDate', 'subStatus')
      .where('cardIssued', true)
      .whereNotNull('credilioLeadId')
      .where('credilioLeadId', '>', 0);

    if (leadIds?.length) {
      query.whereIn('credilioLeadId', leadIds);
    } else {
      query.whereBetween('cardIssuedDate', [fromDate, toDate]);
    }

    const leads = await (query as unknown as Promise<LenderLead[]>);

    this.logger.info(`Found ${leads.length} DCB leads with card issued`);
    if (!leads.length) {
      this.logger.info('No DCB leads found to sync');
      return;
    }

    const credilioLeadIds = leads.map((lead) => lead.credilioLeadId);
    const response = await CredilioApiService.credilioLeadCardIssuedStatus(credilioLeadIds);
    if (!response.success || !response.data) {
      this.logger.error(`Failed to fetch pending lead IDs for DCB: ${response.message}`);
      return;
    }

    const pendingLeadIdSet = new Set(response.data);
    const pendingLeads = leads.filter((lead) => pendingLeadIdSet.has(lead.credilioLeadId));
    this.logger.info(`Found ${pendingLeads.length} pending DCB leads to sync`);

    for (const lead of pendingLeads) {
      await CredilioApiService.updateDcbApplicationStatus(lead.customerId, lead.credilioLeadId, {
        current: CredilioGildStatusEnum.CARD_ISSUED,
        canUpdateLeadStatus: true,
        spenseCreatedAt: this.toIsoString(lead.cardIssuedDate),
        subStatus: 'Card issued successfully',
      });
    }
  }

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    try {
      const fromDate = this.from
        ? DateTime.fromFormat(this.from, 'yyyy-MM-dd').startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss')
        : DateTime.now().minus({ days: 3 }).startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

      const toDate = this.to
        ? DateTime.fromFormat(this.to, 'yyyy-MM-dd').endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss')
        : DateTime.now().endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

      const leadIds = this.leadids?.length ? this.leadids : undefined;
      const lenderFilter = this.lender?.toUpperCase();

      if (leadIds && !lenderFilter) {
        this.logger.error('--lender is required when --lead-ids is provided');
        return;
      }

      if (!lenderFilter || lenderFilter === 'SBM') {
        await this.processSbmLeads(fromDate, toDate, leadIds);
      }
      if (!lenderFilter || lenderFilter === 'DCB') {
        await this.processDcbLeads(fromDate, toDate, leadIds);
      }
    } catch (error) {
      this.logger.error(`Error processing leads: ${error}`);
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
