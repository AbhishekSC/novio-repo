import { CredilioApiStatusEnum, CredilioStepEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import CredilioRequestResponseLog from 'App/Models/CredilioRequestResponseLog';

class CredilioRequestResponseLogService {
  public async getLatestLogByStep(
    customerId: number,
    step: CredilioStepEnum,
    status = CredilioApiStatusEnum.SUCCESS,
  ): Promise<CredilioRequestResponseLog | null> {
    return CredilioRequestResponseLog.query().where({ customerId, step, status }).orderBy('createdAt', 'desc').first();
  }
}

export default new CredilioRequestResponseLogService();
