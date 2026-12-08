import NovioCardMaster from 'App/Models/NovioCardMaster';
import LenderProduct from 'App/Models/LenderProduct';
import { ProductEnum } from 'Contracts/enums/ProductEnum';
import { LenderEnum } from '../../contracts/enums/Lender';

class NovioCardMasterService {
  public async getActiveNovioCards(isDiscoveryUser = false): Promise<NovioCardMaster[]> {
    const novioCards = await NovioCardMaster.query()
      .where(NovioCardMaster.columnName('isActive'), true)
      .whereHas('lenderProduct', (query) => {
        query
          .where(LenderProduct.columnName('productId'), ProductEnum.CREDIT_CARD)
          .where(LenderProduct.columnName('isActive'), true)
          .where(LenderProduct.columnName('isAppActive'), true);
      })
      .if(isDiscoveryUser, (query) => {
        query.whereNot(NovioCardMaster.columnName('lenderId'), LenderEnum.YES_NOVIO);
      })
      .preload('lenderProduct', (query) => {
        query.preload('lender');
      });

    return this.sortByLenderProductAndCardOrder(novioCards);
  }

  private sortByLenderProductAndCardOrder(novioCards: NovioCardMaster[]): NovioCardMaster[] {
    return [...novioCards].sort((left, right) => {
      const leftLenderOrder = left.lenderProduct?.order ?? Number.MAX_SAFE_INTEGER;
      const rightLenderOrder = right.lenderProduct?.order ?? Number.MAX_SAFE_INTEGER;

      if (leftLenderOrder !== rightLenderOrder) {
        return leftLenderOrder - rightLenderOrder;
      }

      return left.order - right.order;
    });
  }
}

export default new NovioCardMasterService();
