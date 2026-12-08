import { BaseCommand } from '@adonisjs/core/build/standalone';
import { CredilioApiStatusEnum, CredilioStepEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import UpdateStatusService, { UpdateStatusRequestType } from 'App/Libraries/CredilioApi/UpdateStatus';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';
import Utils from 'App/Utils/Utils';
import { CredilioGildStatusEnum } from 'Contracts/enums/SbmSpense';
import { CountType } from 'Contracts/types/Core';

type GetDataType = {
  id: number;
  customerId: number;
  retryCount: number;
  request: UpdateStatusRequestType;
};
export default class CredilioStatusUpdateRetry extends BaseCommand {
  public static commandName = 'credilio:sbm-status-update-retry';

  public static description = 'Retry SBM Gild Status Update';

  public static settings = {
    loadApp: true,
    stayAlive: true,
  };

  public async run(): Promise<void> {
    this.logger.log('Process Started!!!');
    const batchSize = 100;
    const [{ count: totalCount }] = (await this.getData({ countOnly: true })) as CountType[];
    this.logger.log(`Total rows to process: ${totalCount}`);
    const step = CredilioStepEnum.UPDATE_CREDILIO_GILD_APPLICATION_STATUS;
    const totalBatches = Math.ceil(totalCount / batchSize);
    for (let i = 0; i < totalBatches; i++) {
      const offset = i * batchSize;
      const data = (await this.getData({ offset, batchSize })) as GetDataType[];

      for (let j = 0; j < data.length; j++) {
        const log = data[j];
        try {
          const creditCardMasterApiService = new UpdateStatusService();
          const creditCardMasterApiResponse = await creditCardMasterApiService.call(log.request);
          await CredilioRequestResponseLog.updateOneBy(
            { id: log.id },
            {
              step,
              status: creditCardMasterApiResponse.response?.success
                ? CredilioApiStatusEnum.SUCCESS
                : CredilioApiStatusEnum.FAILED,
              response: creditCardMasterApiResponse.response,
              responseRaw: JSON.stringify(creditCardMasterApiResponse.response),
              responseTime: creditCardMasterApiResponse.responseTime,
              retryCount: log.retryCount + 1,
            },
          );
          this.logger.logUpdate(`PROGRESS: ${Utils.getProgressBar(i * batchSize + j + 1, totalCount)}`);
        } catch (error) {
          const message = Utils.collectionToString(error.messages ?? error.message ?? error);

          this.logger.error(`Error occured for [${log.customerId}]: [${message}]`);
          await CredilioRequestResponseLog.validateUpdate(log.id, {
            customerId: log.customerId,
            step,
            status: CredilioApiStatusEnum.FAILED,
            errorDetails: error,
            retryCount: log.retryCount + 1,
          });
        }
      }
    }
    this.logger.info('Process Stopped!');
    process.exit();
  }

  public async getData(options: {
    countOnly?: boolean;
    batchSize?: number;
    offset?: number;
  }): Promise<CountType[] | GetDataType[]> {
    const baseQuery = CredilioRequestResponseLog.query()
      .where('step', CredilioStepEnum.UPDATE_CREDILIO_GILD_APPLICATION_STATUS)
      .andWhere('status', CredilioApiStatusEnum.FAILED)
      .andWhereRaw(`${CredilioRequestResponseLog.queryColumn('retryCount')} <= 10`)
      .andWhereRaw(
        `${CredilioRequestResponseLog.queryColumn('request')} -> 'data' ->> 'current' = '${
          CredilioGildStatusEnum.CARD_ISSUED
        }'`,
      );

    if (options?.offset !== undefined && options?.batchSize && !options?.countOnly) {
      baseQuery.offset(options.offset).limit(options.batchSize);
    }

    return options?.countOnly
      ? baseQuery.pojo<CountType>().count('*')
      : baseQuery
          .pojo<GetDataType>()
          .select([
            `${CredilioRequestResponseLog.queryColumn('id')} as id`,
            `${CredilioRequestResponseLog.queryColumn('customerId')} as customerId`,
            `${CredilioRequestResponseLog.queryColumn('retryCount')} as retryCount`,
            `${CredilioRequestResponseLog.queryColumn('request')} as request`,
          ]);
  }
}
