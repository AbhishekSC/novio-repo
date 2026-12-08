import { BaseCommand } from '@adonisjs/core/build/standalone';
import EmailQueue from 'App/Queues/EmailQueue';
import { EmailTemplateEnum } from 'Contracts/enums/EmailTemplateEnum';
import Database from '@ioc:Adonis/Lucid/Database';
import Excel from 'exceljs';
import { DateTime } from 'luxon';
import * as os from 'os';
import * as path from 'path';
import Zip from 'App/Utils/Zip';
import DocumentService from 'App/Services/DocumentService';

interface SbmOnboardingMonitorReportType {
  event_name: string | null;
  error_threshold_percent: number;
  hour_event_count: number;
  hour_error_percent: number;
  hour_error_percent_status: string | null;
  day_event_count: number;
  day_error_percent: number;
  day_error_percent_status: string | null;
}

export default class SbmOnboardingMonitorReport extends BaseCommand {
  public static commandName = 'report:sbm-onboarding-monitor';

  public static description = 'Send SBM onboarding monitoring report';

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    const hrStart = process.hrtime();
    const rawQuery = `
    WITH dates AS (SELECT CURRENT_DATE::TIMESTAMP AT TIME ZONE 'Asia/Kolkata' AS day_start, (CURRENT_DATE::TIMESTAMP + INTERVAL '24 HOUR') AT TIME ZONE 'Asia/Kolkata'  AS day_end, CURRENT_TIMESTAMP(0) - INTERVAL '60 minute' AS hour_start, CURRENT_TIMESTAMP(0) AS hour_end),
event_list AS (SELECT
  CST.customer_id,
  CST.created_at,
  CST.event_name,
  CST.response->'event'->'data'->>'code' AS event_code,
  CST.response->'event'->'data'->>'type' AS event_type,
  CST.response->'event'->'data'->>'status' AS event_status,
  ROW_NUMBER() OVER (PARTITION BY CST.customer_id ORDER BY CST.created_at DESC) AS row_num
FROM
  tbl_sbm_customer_details SCD
  JOIN tbl_customer_spense_timelines CST ON SCD.customer_id = CST.customer_id
WHERE
  CST.created_at BETWEEN (SELECT day_start FROM dates) AND (SELECT day_end FROM dates)
  AND CST.event_name LIKE 'BANKING_ONBOARDING_%'),
combined_event_list AS (SELECT
  SWM.event_name,
  SWM.event_type,
  SWM.event_code,
  SWM.event_status,
  SWM.description,
  SWM.is_error,
  SWM.sort_order,
  SWM.error_threshold_percent,
  EL.created_at
FROM
  tbl_spense_webhook_master SWM
  LEFT JOIN event_list EL ON SWM.event_name = EL.event_name AND COALESCE(SWM.event_code, '') = COALESCE(EL.event_code, '') AND COALESCE(SWM.event_type, '') = COALESCE(EL.event_type, '') AND COALESCE(SWM.event_status, '') = COALESCE(EL.event_status, '')
WHERE EL.row_num = 1
ORDER BY SWM.sort_order),
summary_event_list AS (SELECT
  DISTINCT event_name,
  sort_order,
  error_threshold_percent,

  COUNT(*) FILTER (WHERE created_at BETWEEN (SELECT hour_start FROM dates) AND (SELECT hour_end FROM dates)) OVER (PARTITION BY event_name) AS hour_event_count,
  COUNT(*) FILTER (WHERE is_error = FALSE AND created_at BETWEEN (SELECT hour_start FROM dates) AND (SELECT hour_end FROM dates)) OVER (PARTITION BY event_name) AS hour_event_success_count,
  COUNT(*) FILTER (WHERE is_error = TRUE AND created_at BETWEEN (SELECT hour_start FROM dates) AND (SELECT hour_end FROM dates)) OVER (PARTITION BY event_name) AS hour_event_error_count,

  COUNT(*) OVER (PARTITION BY event_name) AS day_event_count,
  COUNT(*) FILTER(WHERE is_error = FALSE) OVER (PARTITION BY event_name) AS day_event_success_count,
  COUNT(*) FILTER(WHERE is_error = TRUE) OVER (PARTITION BY event_name) AS day_event_error_count
FROM combined_event_list
ORDER BY event_name, sort_order),
event_summary AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY event_name) AS row_num FROM summary_event_list ORDER BY sort_order),
aggregated_event_summary AS (SELECT
  event_name,
  sort_order,
  error_threshold_percent,

  hour_event_count,
  hour_event_error_count,
  ROUND(hour_event_error_count * 100 / NULLIF(hour_event_count, 0), 2) AS hour_error_percent,

  day_event_count,
  day_event_error_count,
  ROUND(day_event_error_count * 100 / NULLIF(day_event_count, 0), 2) AS day_error_percent
FROM event_summary WHERE row_num = 1 ORDER BY sort_order)
SELECT
  event_name,
  error_threshold_percent,

  hour_event_count,
  hour_error_percent,
  CASE WHEN (hour_error_percent >= error_threshold_percent * 4) THEN 'RED' WHEN (hour_error_percent >= error_threshold_percent * 2) THEN 'ORANGE' WHEN (hour_error_percent >= error_threshold_percent) THEN 'YELLOW' ELSE 'OK' END AS hour_error_percent_status,

  day_event_count,
  day_error_percent,
  CASE WHEN (day_error_percent >= error_threshold_percent * 4) THEN 'RED' WHEN (day_error_percent >= error_threshold_percent * 2) THEN 'ORANGE' WHEN (day_error_percent >= error_threshold_percent) THEN 'YELLOW' ELSE 'OK' END AS day_error_percent_status
FROM aggregated_event_summary
ORDER BY sort_order
    `;

    const result = await Database.rawQuery(rawQuery, { connection: 'pg_read' });

    const rows = result.rows as SbmOnboardingMonitorReportType[];
    const alerts = {
      totalDayCount: 0,
      redDayCount: 0,
      orangeDayCount: 0,
      yellowDayCount: 0,
      totalHourCount: 0,
      redHourCount: 0,
      orangeHourCount: 0,
      yellowHourCount: 0,
    };
    for (const row of rows) {
      if (row.day_error_percent_status === 'RED') {
        alerts.totalDayCount++;
        alerts.redDayCount++;
      } else if (row.day_error_percent_status === 'ORANGE') {
        alerts.totalDayCount++;
        alerts.orangeDayCount++;
      } else if (row.day_error_percent_status === 'YELLOW') {
        alerts.totalDayCount++;
        alerts.yellowDayCount++;
      }

      if (row.hour_error_percent_status === 'RED') {
        alerts.totalHourCount++;
        alerts.redHourCount++;
      } else if (row.hour_error_percent_status === 'ORANGE') {
        alerts.totalHourCount++;
        alerts.orangeHourCount++;
      } else if (row.hour_error_percent_status === 'YELLOW') {
        alerts.totalHourCount++;
        alerts.yellowHourCount++;
      }
    }

    let columns = [{ header: 'No data found.' }];
    let data = [];
    if (result.rowCount > 0) {
      columns = Object.keys(result.rows[0]).map((field) => ({ header: field, key: field }));
      data = result.rows;
    }

    const workbook = new Excel.Workbook();
    const worksheet = workbook.addWorksheet('data');
    worksheet.columns = columns;
    worksheet.addRows(data);
    const buffer = (await workbook.xlsx.writeBuffer()) as Buffer;

    const fileName = `sbm_onboarding_monitor_${DateTime.local().toFormat('yyyy_MM_dd_HH_mm')}.xlsx`;
    const file = path.join(os.tmpdir(), fileName);
    const zipFile = await Zip.file({
      inFile: file,
      buffer,
    });

    const link = await DocumentService.uploadReportFile(zipFile);

    const filteredRows = rows.filter((row) => {
      return row.day_error_percent_status !== 'OK' || row.hour_error_percent_status !== 'OK';
    });

    const hasAlerts = alerts.totalDayCount > 0 || alerts.totalHourCount > 0;
    const subject = hasAlerts
      ? `${alerts.redHourCount},${alerts.orangeHourCount},${alerts.yellowHourCount} - ${alerts.redDayCount},${alerts.orangeDayCount},${alerts.yellowDayCount} - SBM Onboarding`
      : 'All OK - SBM Onboarding';

    await EmailQueue.sendInstant({
      template: EmailTemplateEnum.SBM_ONBOARDING_MONITOR,
      email: [
        'pradeep.saroj@credilio.in',
        'munjal@credilio.in',
        'manoj.chaurasiya@credilio.in',
        'rolvy@credilio.in',
        'mohid@credilio.in',
        'abhishek.daware@credilio.in',
        'diptanu.ghosh@credilio.in',
        'kartik.shanker@credilio.in',
        'priyanka.maurya@credilio.in',
      ],
      params: {
        subject,
        redDayCount: alerts.redDayCount,
        orangeDayCount: alerts.orangeDayCount,
        yellowDayCount: alerts.yellowDayCount,
        redHourCount: alerts.redHourCount,
        orangeHourCount: alerts.orangeHourCount,
        yellowHourCount: alerts.yellowDayCount,
        rows: filteredRows,
        link,
      },
    });

    const hrEnd = process.hrtime(hrStart);
    this.logger.info(`Execution time: ${hrEnd[0]}, ${hrEnd[1] / 1000000}`, 'STATS');
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
