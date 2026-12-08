import { BaseCommand } from '@adonisjs/core/build/standalone';
import Customer from 'App/Models/Customer';
import CustomerSpenseTimeline from 'App/Models/CustomerSpenseTimeline';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import SpenseWebhookLog from 'App/Models/SpenseWebhookLog';
import SpenseQueue from 'App/Queues/SpenseQueue';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { SpenseDecryptedDataType } from 'Contracts/types/Spense';

const spenseCardIssuedResponse: SpenseDecryptedDataType | Record<string, unknown> = {
  event: {
    data: {
      type: 'success',
      card_id: null,
      message: 'Customer created successfully',
      customer_id: null,
    },
    source: 'NOVIO',
    name: 'BANKING_ONBOARDING_SC_CREATE',
    event_id: null,
  },
  context: {
    email: null,
    phone: null,
    attributes: {
      module: '/banking/sbm/credit_card/CRE',
      customerId: null,
    },
  },
};

export default class CustomerSpenseMarkCardIssued extends BaseCommand {
  public static commandName = 'spense:customer-mark-card-issued';

  public static description = '';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    const batchSize = 100;

    const [{ count }] = await SbmCustomerDetail.query()
      .pojo<CountType>()
      .count('*')
      .innerJoin(
        CustomerSpenseTimeline.table,
        SbmCustomerDetail.queryColumn('customerId'),
        CustomerSpenseTimeline.queryColumn('customerId'),
      )
      .whereLike(CustomerSpenseTimeline.queryColumn('eventName'), 'BANKING_CREDIT_CARD%')
      .andWhereNot(SbmCustomerDetail.queryColumn('cardIssued'), true);

    const loopSize = Math.ceil(count / batchSize);

    for (let index = 0; index < loopSize; index++) {
      const offset = index * batchSize;
      const customerSbmDetailList = await SbmCustomerDetail.query()
        .select(
          SbmCustomerDetail.queryColumn('id'),
          SbmCustomerDetail.queryColumn('customerId'),
          SbmCustomerDetail.queryColumn('email'),
          SbmCustomerDetail.queryColumn('mobile'),
        )
        .innerJoin(
          CustomerSpenseTimeline.table,
          SbmCustomerDetail.queryColumn('customerId'),
          CustomerSpenseTimeline.queryColumn('customerId'),
        )
        .whereLike(CustomerSpenseTimeline.queryColumn('eventName'), 'BANKING_CREDIT_CARD%')
        .andWhereNot(SbmCustomerDetail.queryColumn('cardIssued'), true)
        .preload('customer', (query) => {
          query.select(Customer.queryColumn('code'));
        })
        .offset(offset)
        .limit(batchSize);

      for (const [entry, customerSbmDetail] of customerSbmDetailList.entries()) {
        const decryptedResponse: SpenseDecryptedDataType | Record<string, unknown> = { ...spenseCardIssuedResponse };
        decryptedResponse.context = {
          email: customerSbmDetail.email,
          phone: customerSbmDetail.mobile,
          attributes: {
            module: '/banking/sbm/credit_card/CRE',
            customerId: customerSbmDetail.customer?.code,
          },
        };
        try {
          const spenseWebhookLog = await SpenseWebhookLog.validateCreate({
            response: { ...decryptedResponse, encrypted: 'FAKE_ENCRYPTED_RESPONSE' },
            decryptedResponse,
            customerId: customerSbmDetail.customerId,
            remark: 'WEBHOOK_CREATED_FROM_NOVIO',
            retryCount: 0,
          });
          await SpenseQueue.process({ spenseWebhookLogId: spenseWebhookLog.id });
        } catch (error) {
          this.logger.info(error);
        }
        this.logger.logUpdate(`SC CREATE PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
      }
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
