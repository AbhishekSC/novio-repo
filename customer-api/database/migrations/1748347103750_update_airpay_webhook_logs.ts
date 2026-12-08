import Database from '@ioc:Adonis/Lucid/Database';
import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import PaymentWebhookLog from 'App/Models/PaymentWebhookLog';

export default class UpdateAirpayWebhookLogs extends BaseSchema {
  public async up(): Promise<void> {
    await Database.rawQuery(`
  UPDATE ${PaymentWebhookLog.table}
  SET order_id = 
    CASE 
      WHEN jsonb_exists(response, 'TRANSACTIONID')
      THEN response->>'TRANSACTIONID'
      ELSE NULL
    END
`);
  }

  public async down(): Promise<void> {
    await Database.rawQuery(`
  UPDATE ${PaymentWebhookLog.table}
  SET order_id = NULL
  WHERE jsonb_exists(response, 'TRANSACTIONID');
`);
  }
}
