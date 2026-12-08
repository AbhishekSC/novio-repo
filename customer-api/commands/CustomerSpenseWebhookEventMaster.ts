import { BaseCommand } from '@adonisjs/core/build/standalone';
import Database from '@ioc:Adonis/Lucid/Database';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SpenseWebhookEventMaster from 'App/Models/SpenseWebhookEventMaster';
import CustomerSpenseWebhookEventMasterReport from 'App/Reports/CustomerSpenseWebhookEventMasterReport';
import { CustomerSpenseWebhookEventType } from 'App/Reports/CustomerSpenseWebhookEventMasterReport';

export default class CustomerSpenseWebhookEventMaster extends BaseCommand {
  public static commandName = 'customer:spense-webhook-event-master';

  public static description = '';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');

    const customerSpenseTimeline = await CustomerSpenseTimeline.query()
      .pojo<CustomerSpenseWebhookEventType>()
      .select(Database.raw(`DISTINCT ${CustomerSpenseTimeline.columnName('eventName')} AS "eventName"`))
      .whereRaw(`${CustomerSpenseTimeline.columnName('createdAt')} > CURRENT_DATE - INTERVAL '1 days'`)
      .andWhereRaw(
        `${CustomerSpenseTimeline.columnName('eventName')} NOT IN (SELECT ${SpenseWebhookEventMaster.columnName(
          'name',
        )} FROM ${SpenseWebhookEventMaster.table})`,
      );

    const customerSpenseWebhookEventMasterReport = new CustomerSpenseWebhookEventMasterReport();
    await customerSpenseWebhookEventMasterReport.generateCustomerSpenseWebhookEventReport(customerSpenseTimeline);

    if (customerSpenseTimeline.length) {
      for (const row of customerSpenseTimeline) {
        await SpenseWebhookEventMaster.validateCreate({ name: row.eventName });
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
    process.exit();
  }
}
