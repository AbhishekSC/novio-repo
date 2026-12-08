import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CleverTapQueueLog from 'App/Models/CleverTapQueueLog';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';
import CustomerApiToken from 'App/Models/CustomerApiToken';
import CustomerValuePack from 'App/Models/CustomerValuePack';
import MixPanelQueueLog from 'App/Models/MixPanelQueueLog';
import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';

export default class AddIndexConstraintOnTableColumns extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(
      `CREATE INDEX ${CustomerApiToken.table}_${CustomerApiToken.columnName('createdAt')}_index ON ${
        CustomerApiToken.table
      }(${CustomerApiToken.columnName('createdAt')})`,
    );
    await this.raw(
      `CREATE INDEX ${CustomerApiToken.table}_${CustomerApiToken.columnName('mobileId')}_index ON ${
        CustomerApiToken.table
      }(${CustomerApiToken.columnName('mobileId')})`,
    );

    await this.raw(
      `CREATE INDEX ${SpenseWebhookLog.table}_${SpenseWebhookLog.columnName('error')}_index ON ${
        SpenseWebhookLog.table
      }(${SpenseWebhookLog.columnName('error')})`,
    );
    await this.raw(
      `CREATE INDEX ${SpenseWebhookLog.table}_${SpenseWebhookLog.columnName('processed')}_index ON ${
        SpenseWebhookLog.table
      }(${SpenseWebhookLog.columnName('processed')})`,
    );
    await this.raw(
      `CREATE INDEX ${SpenseWebhookLog.table}_${SpenseWebhookLog.columnName('retryCount')}_index ON ${
        SpenseWebhookLog.table
      }(${SpenseWebhookLog.columnName('retryCount')})`,
    );

    await this.raw(
      `CREATE INDEX ${CredilioRequestResponseLog.table}_${CredilioRequestResponseLog.columnName(
        'retryCount',
      )}_index ON ${CredilioRequestResponseLog.table}(${CredilioRequestResponseLog.columnName('retryCount')})`,
    );
    await this.raw(
      `CREATE INDEX ${CredilioRequestResponseLog.table}_request_data_current_index ON ${CredilioRequestResponseLog.table}((request -> 'data' ->> 'current'))`,
    );

    await this.raw(
      `CREATE INDEX ${CleverTapQueueLog.table}_${CleverTapQueueLog.columnName('error')}_index ON ${
        CleverTapQueueLog.table
      }(${CleverTapQueueLog.columnName('error')})`,
    );
    await this.raw(
      `CREATE INDEX ${CleverTapQueueLog.table}_${CleverTapQueueLog.columnName('sent')}_index ON ${
        CleverTapQueueLog.table
      }(${CleverTapQueueLog.columnName('sent')})`,
    );
    await this.raw(
      `CREATE INDEX ${CleverTapQueueLog.table}_${CleverTapQueueLog.columnName('retryCount')}_index ON ${
        CleverTapQueueLog.table
      }(${CleverTapQueueLog.columnName('retryCount')})`,
    );

    await this.raw(
      `CREATE INDEX ${MixPanelQueueLog.table}_${MixPanelQueueLog.columnName('error')}_index ON ${
        MixPanelQueueLog.table
      }(${MixPanelQueueLog.columnName('error')})`,
    );
    await this.raw(
      `CREATE INDEX ${MixPanelQueueLog.table}_${MixPanelQueueLog.columnName('sent')}_index ON ${
        MixPanelQueueLog.table
      }(${MixPanelQueueLog.columnName('sent')})`,
    );
    await this.raw(
      `CREATE INDEX ${MixPanelQueueLog.table}_${MixPanelQueueLog.columnName('retryCount')}_index ON ${
        MixPanelQueueLog.table
      }(${MixPanelQueueLog.columnName('retryCount')})`,
    );

    await this.raw(
      `CREATE INDEX ${CustomerValuePack.table}_${CustomerValuePack.columnName('transactionStatus')}_index ON ${
        CustomerValuePack.table
      }(${CustomerValuePack.columnName('transactionStatus')})`,
    );
    await this.raw(
      `CREATE INDEX ${CustomerValuePack.table}_${CustomerValuePack.columnName('isDeleted')}_index ON ${
        CustomerValuePack.table
      }(${CustomerValuePack.columnName('isDeleted')})`,
    );
  }

  public async down(): Promise<void> {
    await this.raw(`DROP INDEX ${CustomerApiToken.table}_${CustomerApiToken.columnName('createdAt')}_index`);
    await this.raw(`DROP INDEX ${CustomerApiToken.table}_${CustomerApiToken.columnName('mobileId')}_index`);

    await this.raw(`DROP INDEX ${SpenseWebhookLog.table}_${SpenseWebhookLog.columnName('error')}_index`);
    await this.raw(`DROP INDEX ${SpenseWebhookLog.table}_${SpenseWebhookLog.columnName('processed')}_index`);
    await this.raw(`DROP INDEX ${SpenseWebhookLog.table}_${SpenseWebhookLog.columnName('retryCount')}_index`);

    await this.raw(
      `DROP INDEX ${CredilioRequestResponseLog.table}_${CredilioRequestResponseLog.columnName('retryCount')}_index`,
    );
    await this.raw(`DROP INDEX ${CredilioRequestResponseLog.table}_request_data_current_index`);

    await this.raw(`DROP INDEX ${CleverTapQueueLog.table}_${CleverTapQueueLog.columnName('error')}_index`);
    await this.raw(`DROP INDEX ${CleverTapQueueLog.table}_${CleverTapQueueLog.columnName('sent')}_index`);
    await this.raw(`DROP INDEX ${CleverTapQueueLog.table}_${CleverTapQueueLog.columnName('retryCount')}_index`);

    await this.raw(`DROP INDEX ${MixPanelQueueLog.table}_${MixPanelQueueLog.columnName('error')}_index`);
    await this.raw(`DROP INDEX ${MixPanelQueueLog.table}_${MixPanelQueueLog.columnName('sent')}_index`);
    await this.raw(`DROP INDEX ${MixPanelQueueLog.table}_${MixPanelQueueLog.columnName('retryCount')}_index`);

    await this.raw(`DROP INDEX ${CustomerValuePack.table}_${CustomerValuePack.columnName('transactionStatus')}_index`);
    await this.raw(`DROP INDEX ${CustomerValuePack.table}_${CustomerValuePack.columnName('isDeleted')}_index`);
  }
}
