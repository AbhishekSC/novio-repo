import UnProcessableException from 'App/Exceptions/UnProcessableException';
import BatchUpdate from 'App/Models/BatchUpdate';
import { LenderMisBatchUpdateTypeEnum } from 'Contracts/enums/BatchUpdate';
import { DateTime } from 'luxon';
import LenderMisBatchUpdateRowService from './LenderMisBatchUpdateRowService';

export type BatchUpdateSearchType = Partial<{
  page: number;
  limit: number;
  adminId: number;
  from: string;
  to: string;
  type: LenderMisBatchUpdateTypeEnum;
}>;

class BatchUpdateService {
  public async showMisBatchUpdate(payload: BatchUpdateSearchType): Promise<BatchUpdate[]> {
    return BatchUpdate.query()
      .if(payload.adminId, (ifQuery) => {
        ifQuery.where(BatchUpdate.queryColumn('adminId'), payload.adminId as number);
      })
      .if(payload.from && payload.to, (ifQuery) => {
        const fromDate = DateTime.fromISO(payload.from as string)
          .startOf('day')
          .toFormat('yyyy-MM-dd HH:mm:ss');
        const toDate = DateTime.fromISO(payload.to as string)
          .endOf('day')
          .toFormat('yyyy-MM-dd HH:mm:ss');

        ifQuery.whereBetween('createdAt', [fromDate, toDate]);
      })
      .where('type', LenderMisBatchUpdateTypeEnum.LENDER_MIS)
      .preload('adminProfile')
      .preload('document')
      .orderBy('createdAt', 'desc')
      .paginate(payload.page || 1, payload.limit);
  }

  public async showMisCsvDocument(batchId: number): Promise<{ csv: string; filePrefix: string }> {
    const LenderMis = await BatchUpdate.find(batchId);

    if (!LenderMis) {
      throw new UnProcessableException('List not found.');
    }

    if (!LenderMis.isComplete) {
      throw new UnProcessableException('Cannot download CSV, Batch processing is not complete.');
    }

    const csv = await LenderMisBatchUpdateRowService.getCsvDocument(batchId);
    const filePrefix = 'BatchUpload-LenderMis';

    return {
      csv,
      filePrefix,
    };
  }
}

export default new BatchUpdateService();
