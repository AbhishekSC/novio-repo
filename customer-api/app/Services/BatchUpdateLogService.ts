import { DateTime } from 'luxon';
import _ from 'lodash';
import BatchUpdateLog from 'App/Models/BatchUpdateLog';

class BatchUpdateLogService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async storeError(batchUpdateLogId: number, error: any): Promise<void> {
    const errorDetails =
      error.messages && _.isObject(error.messages)
        ? Object.entries(error.messages)
            .map((msg) => msg.join(' - '))
            .join(',')
        : error.messages || error.message || error;

    await BatchUpdateLog.validateUpdate(batchUpdateLogId, {
      error: true,
      errorAt: DateTime.local(),
      errorDetails,
    });
  }
}

export default new BatchUpdateLogService();
