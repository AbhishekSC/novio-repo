import { validator } from '@ioc:Adonis/Core/Validator';
import UserRetentionService from 'App/Libraries/Spense/RetainUser';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import SbmUserRetentionBatchUpdateRow, { ErrorTypeEnum } from 'App/Models/SbmUserRetentionBatchUpdateRow';
import SbmUserRetentionQueueLog from 'App/Models/SbmUserRetentionQueueLog';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import AdminSbmUserRetentionService, { SbmUserRetentionJsonType } from 'App/Services/AdminSbmUserRetentionService';
import DocumentService from 'App/Services/DocumentService';
import Utils from 'App/Utils/Utils';
import SbmUserRetentionBatchUpdateRowValidator from 'App/Validators/Requests/SbmUserRetentionBatchUpdateRowValidator';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import _ from 'lodash';
import { DateTime } from 'luxon';
import { BatchUpdateEventOptions } from 'start/events/misc';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import MonitoringService from 'App/Services/MonitoringService';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { LenderEnum } from 'Contracts/enums/Lender';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

type ProcessPayloadType = {
  logId: number;
};

class SbmUserRetentionBatchUpdateQueue extends BaseKafkaQueue<ProcessPayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ logId }: ProcessPayloadType, error: any): Promise<void> {
    await SbmUserRetentionQueueLog.validateUpdate(logId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: error,
    });
  }

  public async send(options: BatchUpdateEventOptions): Promise<void> {
    const sbmUserRetentionQueueLog = await SbmUserRetentionQueueLog.create(options);
    try {
      await this.add({ logId: sbmUserRetentionQueueLog.id });
    } catch (error) {
      await this.storeError({ logId: sbmUserRetentionQueueLog.id }, error);
    }
  }

  public async process(payload: ProcessPayloadType): Promise<boolean> {
    const sbmUserRetentionQueueLog = await SbmUserRetentionQueueLog.find(payload.logId);
    if (!sbmUserRetentionQueueLog) {
      return false;
    }

    if (sbmUserRetentionQueueLog.isCompleted) {
      return true;
    }

    try {
      await sbmUserRetentionQueueLog.load('document');
      if (!sbmUserRetentionQueueLog.document) {
        throw new Error('Document not found');
      }

      const uploadedFileName = sbmUserRetentionQueueLog.document.getStoreInfoKey();
      const filePath = await DocumentService.download(uploadedFileName);

      await this.storeRowWiseData(filePath, sbmUserRetentionQueueLog.id);

      const sbmUserRetentionRows = await SbmUserRetentionBatchUpdateRow.query().where({
        logId: sbmUserRetentionQueueLog.id,
      });

      for (const sbmUserRetentionRow of sbmUserRetentionRows) {
        try {
          const validatedRow = await validator.validate(
            new SbmUserRetentionBatchUpdateRowValidator({
              customerCode: sbmUserRetentionRow.customerCode,
              srNumber: sbmUserRetentionRow.srNumber,
              description: sbmUserRetentionRow.description,
            }),
          );

          const customer = await AdminSbmUserRetentionService.validateAndLoadCustomer(validatedRow.customerCode);

          const requestData = {
            phone: customer.mobile.mobile,
            description: validatedRow.description,
            srNumber: validatedRow.srNumber,
          };

          const userRetentionService = new UserRetentionService();
          const userRetentionResponse = await userRetentionService.call(requestData);

          const isSuccessResponse = userRetentionResponse?.response?.type === 'success';

          await SpenseRequestResponseLog.validateCreate({
            customerId: customer.id,
            step: SpenseStepEnum.SPENSE_USER_RETENTION,
            request: requestData,
            ...userRetentionResponse,
            status: isSuccessResponse ? ResponseStatusEnum.SUCCESS : ResponseStatusEnum.FAILED,
          });

          await SbmUserRetentionBatchUpdateRow.validateUpdate(sbmUserRetentionRow.id, {
            customerCode: validatedRow.customerCode,
            srNumber: validatedRow.srNumber,
            description: validatedRow.description,
            success: isSuccessResponse,
            error: !isSuccessResponse,
            errorType: isSuccessResponse ? null : ErrorTypeEnum.API_ERROR,
            response: userRetentionResponse?.response
              ? JSON.stringify(userRetentionResponse?.response)
              : 'No response from card retention API',
          });

          MonitoringService.logMetric({
            code: MonitoringCode.SPENSE_USER_RETENTION,
            responseTime: userRetentionResponse.responseTime,
            status: isSuccessResponse ? 'success' : 'error',
            payload: requestData,
            ...(isSuccessResponse
              ? {}
              : { error: userRetentionResponse.response, errorDetails: userRetentionResponse.response }),
            response: userRetentionResponse.response,
          });

          if (isSuccessResponse) {
            await SbmCustomerDetail.updateOneBy(
              { customerId: customer.id },
              {
                creditCardClosureWithdraw: true,
                creditCardClosureInitiated: false,
                creditCardClosureInitiatedAt: null,
                creditCardClosureWithdrawAt: DateTime.local(),
              },
            );

            Event.emit('clevertap:customer_card_closure_retention_success', {
              customerId: customer.id,
              step: CleverTapEventEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS,
              eventName: CleverTapEventEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS,
              srNumber: validatedRow.srNumber,
              description: validatedRow.description,
              lenderName: LenderEnum.SBM,
            });

            Event.emit('mixpanel:customer_card_closure_retention_success', {
              customerId: customer.id,
              step: MixPanelEventsEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS,
              eventName: MixPanelEventsEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS,
              srNumber: validatedRow.srNumber,
              description: validatedRow.description,
              lenderName: LenderEnum.SBM,
            });
          }
        } catch (error) {
          const errorDetails = error?.response?.data
            ? error?.response?.data
            : error.messages && _.isObject(error.messages)
            ? Object.entries(error.messages)
                .map((msg) => msg.join(' - '))
                .join(',')
            : error.messages || error.message || error;

          await SbmUserRetentionBatchUpdateRow.validateUpdate(sbmUserRetentionRow.id, {
            errorType: ErrorTypeEnum.VALIDATION_ERROR,
            response: errorDetails,
            error: true,
          });
        }
      }

      await SbmUserRetentionQueueLog.validateUpdate(sbmUserRetentionQueueLog.id, {
        isCompleted: true,
        success: true,
      });

      return true;
    } catch (error) {
      await this.storeError({ logId: sbmUserRetentionQueueLog.id }, error);
      return false;
    }
  }

  private async storeRowWiseData(filePath: string, logId: number): Promise<void> {
    const data = await Utils.csvToJson<SbmUserRetentionJsonType>(filePath);

    const formattedData = data.map((row) => {
      return {
        srNumber: row['SR No']?.trim(),
        customerCode: row['Customer Code']?.trim(),
        description: row.Description?.trim(),
        logId,
      };
    });

    if (formattedData.length === 0) {
      return;
    }

    const batchSize = 500;

    for (let i = 0; i < formattedData.length; i += batchSize) {
      await SbmUserRetentionBatchUpdateRow.createMany(formattedData.slice(i, i + batchSize));
    }
  }
}

export default new SbmUserRetentionBatchUpdateQueue();
