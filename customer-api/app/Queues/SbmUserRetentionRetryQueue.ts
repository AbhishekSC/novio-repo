import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import UserRetentionService from 'App/Libraries/Spense/RetainUser';
import { SpenseStepEnum } from 'App/Libraries/Spense/contract/enums';
import AdminSbmUserRetentionService from 'App/Services/AdminSbmUserRetentionService';
import SbmUserRetentionBatchUpdateRow from 'App/Models/SbmUserRetentionBatchUpdateRow';
import SbmUserRetentionRetryQueueLog from 'App/Models/SbmUserRetentionRetryQueueLog';
import SpenseRequestResponseLog from 'App/Models/SpenseRequestResponseLog';
import MonitoringService from 'App/Services/MonitoringService';
import Utils from 'App/Utils/Utils';
import { ResponseStatusEnum } from 'Contracts/enums/Core';
import { MonitoringCode } from 'Contracts/enums/MonitoringCodeEnum';
import _ from 'lodash';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import { LenderEnum } from 'Contracts/enums/Lender';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';

type ProcessPayloadType = {
  logId: number;
};

class SbmUserRetentionRetryQueue extends BaseKafkaQueue<ProcessPayloadType> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected async storeError({ logId }: ProcessPayloadType, error: any): Promise<void> {
    await SbmUserRetentionRetryQueueLog.validateUpdate(logId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails: Utils.collectionToString(error.messages || error.message || error),
    });
  }

  public async send(batchUpdateRowId: number): Promise<void> {
    const log = await SbmUserRetentionRetryQueueLog.validateCreate({ batchUpdateRowId });
    try {
      await this.add({ logId: log.id });
    } catch (error) {
      await this.storeError({ logId: log.id }, error);
    }
  }

  public async process(payload: ProcessPayloadType): Promise<boolean> {
    const log = await SbmUserRetentionRetryQueueLog.find(payload.logId);
    if (!log) {
      return false;
    }

    const sbmUserRetentionRow = await SbmUserRetentionBatchUpdateRow.find(log.batchUpdateRowId);
    if (!sbmUserRetentionRow) {
      await this.storeError(payload, { message: 'Batch update row not found' });
      return false;
    }

    try {
      const customer = await AdminSbmUserRetentionService.validateAndLoadCustomer(sbmUserRetentionRow.customerCode);

      const requestData = {
        phone: customer.mobile.mobile,
        description: sbmUserRetentionRow.description,
        srNumber: sbmUserRetentionRow.srNumber,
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
          srNumber: sbmUserRetentionRow.srNumber,
          description: sbmUserRetentionRow.description,
          lenderName: LenderEnum.SBM,
        });

        Event.emit('mixpanel:customer_card_closure_retention_success', {
          customerId: customer.id,
          step: MixPanelEventsEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS,
          eventName: MixPanelEventsEnum.CUSTOMER_CARD_CLOSURE_RETENTION_SUCCESS,
          srNumber: sbmUserRetentionRow.srNumber,
          description: sbmUserRetentionRow.description,
          lenderName: LenderEnum.SBM,
        });
      }

      await SbmUserRetentionBatchUpdateRow.validateUpdate(sbmUserRetentionRow.id, {
        success: isSuccessResponse,
        error: !isSuccessResponse,
        retryCount: sbmUserRetentionRow.retryCount + 1,
        response: userRetentionResponse?.response
          ? JSON.stringify(userRetentionResponse.response)
          : 'No response from card retention API',
      });

      await SbmUserRetentionRetryQueueLog.validateUpdate(log.id, {
        success: isSuccessResponse,
        error: !isSuccessResponse,
        ...(isSuccessResponse
          ? {}
          : {
              errorAt: DateTime.local(),
              errorDetails: `API returned non-success response: ${JSON.stringify(userRetentionResponse?.response)}`,
            }),
      });

      return isSuccessResponse;
    } catch (error) {
      const errorDetails = error?.response?.data
        ? error.response.data
        : error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages as Record<string, unknown>)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

      await SbmUserRetentionBatchUpdateRow.validateUpdate(sbmUserRetentionRow.id, {
        error: true,
        retryCount: sbmUserRetentionRow.retryCount + 1,
        response: Utils.collectionToString(errorDetails),
      });

      await this.storeError(payload, { message: errorDetails });
      return false;
    }
  }
}

export default new SbmUserRetentionRetryQueue();
