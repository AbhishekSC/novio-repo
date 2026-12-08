import path from 'path';
import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { DateTime } from 'luxon';
import Utils from 'App/Utils/Utils';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { AttributionSourceEnum } from 'Contracts/enums/AppsFlyer';
import { LenderEnum } from 'Contracts/enums/Lender';
import { LeadAttributionType, UtmType } from 'Contracts/types/Customer';

const fileName = 'Lead_Attribution.csv';

type CsvAttributionRow = {
  credilio_lead_id: string;
  utm_source: string;
  utm_campaign: string;
  referrer: string;
  organization_code: string;
  attribution_source: string;
  utm_partner_name: string;
  utm_advisor_code: string;
  utm_agent_id: string;
  utm_card: string;
  utm_customer_id: string;
  utm_apply_for: string;
  utm_term: string;
  utm_medium: string;
  gcl_id: string;
  af_ad: string;
  af_c_id: string;
  af_ad_id: string;
  af_adset: string;
  campaign: string;
  af_channel: string;
  af_adset_id: string;
  media_source: string;
  campaign_type: string;
  advertising_id: string;
  is_retargeting: string;
};

export default class LeadAttributionMigrate extends BaseCommand {
  public static commandName = 'lead-attribution:migrate';

  public static description = 'Backfill lead attribution for existing leads from a CSV file';

  public static settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Lender to migrate attribution for (SBM, DCB_NOVIO, YES_NOVIO, IOB_NOVIO)' })
  public lender: LenderEnum;

  @flags.number({ description: 'Batch size for processing leads' })
  public batchSize: number;

  private get lenderType(): LenderEnum {
    const lender = this.lender || LenderEnum.SBM;
    if (lender !== LenderEnum.SBM) {
      this.logger.error(`Attribution migration not yet supported for lender: ${lender}`);
      process.exit(1);
    }
    return lender;
  }

  public async run(): Promise<void> {
    if (this.lenderType === LenderEnum.SBM) {
      await this.migrateSbmAttribution();
    }
  }

  private async migrateSbmAttribution(): Promise<void> {
    const filePath = this.getFilePath(fileName);
    const rows = await Utils.csvToJson<CsvAttributionRow>(filePath);
    const totalCount = rows.length;
    this.logger.info(`Loaded ${totalCount} rows from ${filePath}`);

    if (totalCount === 0) {
      return;
    }

    const batchSize = this.batchSize || 500;

    let updated = 0;
    let alreadyHadAttribution = 0;
    let notFound = 0;
    let skipped = 0;
    let processed = 0;

    for (let offset = 0; offset < rows.length; offset += batchSize) {
      const batchRows = rows.slice(offset, offset + batchSize);
      const leadIds = batchRows.map((row) => Number(row.credilio_lead_id)).filter((id) => !!id);

      const leadDetails =
        leadIds.length > 0
          ? await SbmCustomerDetail.query().whereIn('credilioLeadId', leadIds).select('id', 'credilioLeadId', 'meta')
          : [];

      const leadByCredilioLeadId = new Map(leadDetails.map((lead) => [lead.credilioLeadId, lead] as const));

      for (const row of batchRows) {
        processed++;
        const credilioLeadId = Number(row.credilio_lead_id);

        if (!credilioLeadId) {
          skipped++;
          this.logger.warning(`Row ${processed + 1}: invalid credilio_lead_id`);
          continue;
        }

        const leadDetail = leadByCredilioLeadId.get(credilioLeadId);

        if (!leadDetail) {
          notFound++;
          this.logger.warning(`Row ${processed + 1}: no SBM lead found for credilioLeadId ${credilioLeadId}`);
          continue;
        }

        if (leadDetail.meta?.leadAttributions) {
          alreadyHadAttribution++;
        }

        const attribution = this.buildAttribution(row);
        await SbmCustomerDetail.validateUpdate(leadDetail.id, {
          meta: Object.assign({}, leadDetail.meta, { leadAttributions: attribution }),
        });
        updated++;

        this.logger.logUpdate(`Processing: ${Utils.getProgressBar(processed, totalCount)}`);
      }
    }

    this.logger.log('');
    this.logger.success(
      `Done. Updated ${updated} leads, ${alreadyHadAttribution} already had attribution, ${notFound} not found, ${skipped} skipped.`,
    );
  }

  protected get basePath(): string {
    return this.application.appRoot;
  }

  protected getFilePath(name: string): string {
    return path.join(this.basePath, name);
  }

  private buildAttribution(row: CsvAttributionRow): LeadAttributionType {
    const toText = (value?: string): string | undefined => {
      const trimmed = value?.trim();
      return trimmed || undefined;
    };
    const toBoolean = (value?: string): boolean | undefined => {
      const normalized = value?.trim().toLowerCase();
      if (!normalized) {
        return undefined;
      }
      return ['true', '1', 'yes', 'y'].includes(normalized);
    };

    const utm: Partial<UtmType> = {
      utmPartnerName: toText(row.utm_partner_name),
      utmAdvisorCode: toText(row.utm_advisor_code),
      utmAgentId: toText(row.utm_agent_id),
      utmCard: toText(row.utm_card),
      utmCustomerId: toText(row.utm_customer_id),
      utmApplyFor: toText(row.utm_apply_for),
      utmTerm: toText(row.utm_term),
      utmMedium: toText(row.utm_medium),
      gclId: toText(row.gcl_id),
      afAd: toText(row.af_ad),
      afCId: toText(row.af_c_id),
      afAdId: toText(row.af_ad_id),
      afAdset: toText(row.af_adset),
      campaign: toText(row.campaign),
      afChannel: toText(row.af_channel),
      afAdsetId: toText(row.af_adset_id),
      mediaSource: toText(row.media_source),
      campaignType: toText(row.campaign_type),
      advertisingId: toText(row.advertising_id),
      isRetargeting: toBoolean(row.is_retargeting),
    };

    return {
      utmSource: toText(row.utm_source),
      utmCampaign: toText(row.utm_campaign),
      referrer: toText(row.referrer),
      organizationCode: toText(row.organization_code),
      attributionSource: toText(row.attribution_source) as AttributionSourceEnum | undefined,
      assignmentDate: DateTime.now().toISO(),
      utm,
    };
  }
}
