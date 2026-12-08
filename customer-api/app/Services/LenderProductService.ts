import LenderProduct from 'App/Models/LenderProduct';
import { ProductEnum } from 'Contracts/enums/ProductEnum';

class LenderProductService {
  public async getActiveCreditCardProducts(): Promise<LenderProduct[]> {
    return LenderProduct.query()
      .where(LenderProduct.columnName('productId'), ProductEnum.CREDIT_CARD)
      .where(LenderProduct.columnName('isActive'), true)
      .where(LenderProduct.columnName('isAppActive'), true)
      .preload('lender')
      .orderBy(LenderProduct.columnName('order'), 'asc');
  }
}

export default new LenderProductService();
