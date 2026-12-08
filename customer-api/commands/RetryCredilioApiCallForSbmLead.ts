import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import { CredilioApiStatusEnum, CredilioStepEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import UpdateStatusService from 'App/Libraries/CredilioApi/UpdateStatus';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';
import Utils from 'App/Utils/Utils';
import { CountType } from 'Contracts/types/Core';
import { DateTime } from 'luxon';

export default class RetryCredilioApiCallForSbmLead extends BaseCommand {
  public static commandName = 'retry:credilio_api_call_for_sbm_lead';

  public static description = '';

  @flags.array({ description: 'List of customer(s) id' })
  public customers: string[];

  @flags.string({ description: 'Date from which to generate the report.' })
  public date: string;

  public from: string | null = DateTime.now().startOf('day').minus({ days: 1 }).toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

  public to: string | null = DateTime.now().endOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS STARTED!!!');
    try {
      const batchSize = 100;
      if (this.date) {
        this.from = DateTime.fromFormat(this.date, 'yyyy-MM-dd').startOf('day').toUTC().toFormat('yyyy-MM-dd HH:mm:ss');
      }

      const step = CredilioStepEnum.UPDATE_CREDILIO_GILD_APPLICATION_STATUS;
      const [{ count }] = await CredilioRequestResponseLog.query()
        .pojo<CountType>()
        .count('id')
        .where({
          step,
          status: CredilioApiStatusEnum.FAILED,
        })
        .if(this.customers && this.customers.length, (ifQuery) => {
          ifQuery.andWhereIn(CredilioRequestResponseLog.queryColumn('customerId'), this.customers);
        })
        .if(this.date && this.from && this.to, (ifQuery) => {
          ifQuery.andWhereBetween('createdAt', [this.from as string, this.to as string]);
        });

      const loopSize = Math.ceil(count / batchSize);
      for (let index = 0; index < loopSize; index++) {
        const offset = index * batchSize;
        const transactions = await CredilioRequestResponseLog.query()
          .select(
            CredilioRequestResponseLog.queryColumn('id'),
            CredilioRequestResponseLog.queryColumn('customerId'),
            CredilioRequestResponseLog.queryColumn('request'),
          )
          .where({
            step: CredilioStepEnum.UPDATE_CREDILIO_GILD_APPLICATION_STATUS,
            status: CredilioApiStatusEnum.FAILED,
          })
          .if(this.customers && this.customers.length, (ifQuery) => {
            ifQuery.andWhereIn(CredilioRequestResponseLog.queryColumn('customerId'), this.customers);
          })
          .if(this.date && this.from && this.to, (ifQuery) => {
            ifQuery.andWhereBetween('createdAt', [this.from as string, this.to as string]);
          })
          .orderBy(CredilioRequestResponseLog.queryColumn('createdAt'), 'asc')
          .offset(offset)
          .limit(batchSize);

        for (const [entry, transaction] of transactions.entries()) {
          const creditCardMasterApiService = new UpdateStatusService();
          const creditCardMasterApiResponse = await creditCardMasterApiService.call({
            applicationId: transaction.request?.applicationId,
            data: transaction.request?.data,
          });
          const response = creditCardMasterApiResponse.response;

          await CredilioRequestResponseLog.updateOneBy(
            {
              id: transaction.id,
            },
            {
              status: response?.success ? CredilioApiStatusEnum.SUCCESS : CredilioApiStatusEnum.FAILED,
              responseTime: creditCardMasterApiResponse.responseTime,
              response: JSON.stringify(response),
            },
          );
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(index * batchSize + entry + 1, count)}`);
        }
      }
    } catch (error) {
      this.logger.error(
        'Error processing transactions:',
        Utils.collectionToString(error.messages || error.message || error),
      );
    }
    this.logger.info('PROCESS STOPPED!!!');
  }
}
