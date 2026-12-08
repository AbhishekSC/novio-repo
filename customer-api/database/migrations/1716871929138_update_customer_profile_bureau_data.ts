import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import BureauReport from 'App/Models/BureauReport';
import Customer from 'App/Models/Customer';
import BureauReportService from 'App/Services/BureauReportService';
import { BureauRatingEnum } from 'Contracts/enums/Bureau';

const bureauBands = BureauReportService.getBureauBandDetails();

export default class UpdateCustomerProfileBureauData extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`
    update 
      ${Customer.table}
    SET 
      ${Customer.columnName('meta')}['bureauScore'] = to_jsonb((${BureauReport.queryColumn(
        'report',
        'tbr',
      )}->>'score')::int), 
      ${Customer.columnName('meta')}['bureauRating'] = to_jsonb ((
          CASE WHEN (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int >= ${
            bureauBands.VERY_POOR.min
          } AND (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int <= ${bureauBands.VERY_POOR.max} THEN '${
            BureauRatingEnum.VERY_POOR
          }'
          WHEN (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int >= ${
            bureauBands.POOR.min
          } AND (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int <= ${bureauBands.POOR.max} THEN '${
            BureauRatingEnum.POOR
          }'
          WHEN (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int >= ${
            bureauBands.FAIR.min
          } AND (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int <= ${bureauBands.FAIR.max} THEN '${
            BureauRatingEnum.FAIR
          }'
          WHEN (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int >= ${
            bureauBands.GOOD.min
          } AND (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int <= ${bureauBands.GOOD.max} THEN '${
            BureauRatingEnum.GOOD
          }'
          WHEN (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int >= ${
            bureauBands.EXCELLENT.min
          } AND (${BureauReport.queryColumn('report', 'tbr')}->>'score')::int <= ${bureauBands.EXCELLENT.max} THEN '${
            BureauRatingEnum.EXCELLENT
          }'
          END
        )::text
      )
    from 
      ${BureauReport.table} tbr 
    where 
      ${Customer.queryColumn('id')} = ${BureauReport.queryColumn('customerId', 'tbr')} and 
      ${BureauReport.queryColumn('report', 'tbr')}->>'score' is not null and 
      ${BureauReport.queryColumn('report', 'tbr')}->>'score' <> COALESCE(${Customer.queryColumn(
        'meta',
      )}->>'bureauScore', '0');
    `);
  }
}
