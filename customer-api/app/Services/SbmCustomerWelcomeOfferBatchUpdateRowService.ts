import SbmCustomerWelcomeOfferBatchUpdateRow from 'App/Models/SbmCustomerWelcomeOfferBatchUpdateRow';
import { WelcomeOfferJsonType } from 'App/Queues/SbmWelcomeOfferBatchUpdateQueue';
import Utils from 'App/Utils/Utils';

export type WelcomeOfferDownloadType = WelcomeOfferJsonType & { Remark: string };

class SbmCustomerWelcomeOfferBatchUpdateRowService {
  public async getCsvDocument(logId: number): Promise<string> {
    const rows = await SbmCustomerWelcomeOfferBatchUpdateRow.query().where({ logId }).orderBy('createdAt');
    const data = this.processRows(rows);
    const fields = ['Promo Code', 'Offer', 'Remark'];
    return Utils.jsonToCsv<WelcomeOfferDownloadType>(fields, data);
  }

  private processRows(batchUpdateRows: SbmCustomerWelcomeOfferBatchUpdateRow[]): WelcomeOfferDownloadType[] {
    return batchUpdateRows.map((row) => ({
      'Promo Code': row.promoCode,
      Offer: row.offer,
      Remark: row.response,
    }));
  }
}

export default new SbmCustomerWelcomeOfferBatchUpdateRowService();
