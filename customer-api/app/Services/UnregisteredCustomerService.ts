import UnregisteredCustomer from 'App/Models/UnregisteredCustomer';

class UnregisteredCustomerService {
  public async getUnregisteredCustomerByMobile(mobile: number): Promise<UnregisteredCustomer | null> {
    return UnregisteredCustomer.query().where({ mobile }).first();
  }
}

export default new UnregisteredCustomerService();
