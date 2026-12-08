import PersonalLoanMasterService, { PersonalLoanMasterResponseType } from 'App/Services/PersonalLoanMasterService';

export default class PersonalLoanMasterController {
  public async getPersonalLoanMaster(): Promise<PersonalLoanMasterResponseType> {
    return PersonalLoanMasterService.getPersonalLoanMaster();
  }
}
