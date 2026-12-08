import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import Customer from 'App/Models/Customer';
import BureauReportService from 'App/Services/BureauReportService';
import { BureauRatingEnum } from 'Contracts/enums/Bureau';

const bureauBands = BureauReportService.getBureauBandDetails();

export default class UpdateCustomer extends BaseSchema {
  public async up(): Promise<void> {
    this.raw(`
      UPDATE "${Customer.table}" 
        SET 
          meta['bureauRating'] = to_jsonb (
            CASE WHEN (meta->>'bureauScore')::int >= ${bureauBands.VERY_POOR.min} AND (meta->>'bureauScore')::int <= ${bureauBands.VERY_POOR.max} THEN '${BureauRatingEnum.VERY_POOR}'
            WHEN (meta->>'bureauScore')::int >= ${bureauBands.POOR.min} AND (meta->>'bureauScore')::int <= ${bureauBands.POOR.max} THEN '${BureauRatingEnum.POOR}'
            WHEN (meta->>'bureauScore')::int >= ${bureauBands.FAIR.min} AND (meta->>'bureauScore')::int <= ${bureauBands.FAIR.max} THEN '${BureauRatingEnum.FAIR}'
            WHEN (meta->>'bureauScore')::int >= ${bureauBands.GOOD.min} AND (meta->>'bureauScore')::int <= ${bureauBands.GOOD.max} THEN '${BureauRatingEnum.GOOD}'
            WHEN (meta->>'bureauScore')::int >= ${bureauBands.EXCELLENT.min} AND (meta->>'bureauScore')::int <= ${bureauBands.EXCELLENT.max} THEN '${BureauRatingEnum.EXCELLENT}'
            END
          )
        WHERE meta->'bureauRating' is not null and (meta->>'bureauScore')::int is not null and (meta->>'bureauScore')::int >= 300;
    `);
  }
}
