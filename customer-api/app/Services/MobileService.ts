import Mobile from 'App/Models/Mobile';

class MobileService {
  public async getMobile(mobile: number): Promise<Mobile | null> {
    return Mobile.findOneBy({ mobile });
  }
}

export default new MobileService();
