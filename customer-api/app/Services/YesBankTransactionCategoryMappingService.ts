import YesBankTransactionCategoryMapping from 'App/Models/YesBankTransactionCategoryMapping';

export class YesBankTransactionCategoryMappingService {
  public async getTransactionCategories(): Promise<YesBankTransactionCategoryMapping[]> {
    return await YesBankTransactionCategoryMapping.query();
  }
}

export default new YesBankTransactionCategoryMappingService();
