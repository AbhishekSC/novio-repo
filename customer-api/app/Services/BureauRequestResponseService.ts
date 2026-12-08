import BureauRequestResponseLog from 'App/Models/BureauRequestResponseLog';
import { BureauStepEnum } from 'Contracts/enums/Bureau';

class BureauRequestResponseLogService {
  public getLatestBureauStep(payload: {
    customerId?: number;
    customerRegistrationId?: number;
    step: BureauStepEnum;
  }): Promise<BureauRequestResponseLog | null> {
    const customerId = payload.customerId ? { customerId: payload.customerId } : {};
    const customerRegistrationId = payload.customerRegistrationId
      ? { customerRegistrationId: payload.customerRegistrationId }
      : {};

    return BureauRequestResponseLog.query()
      .where({ step: payload.step, ...customerId, ...customerRegistrationId })
      .orderBy('createdAt', 'desc')
      .first();
  }

  public async getLatestStepLog({ step }: { step: BureauStepEnum }): Promise<BureauRequestResponseLog | null> {
    return BureauRequestResponseLog.query().where('step', step).orderBy('createdAt', 'desc').first();
  }
}

export default new BureauRequestResponseLogService();
