import PersonalLoanLead from 'App/Models/PersonalLoanLead';
import { PersonalLoanLeadStatusEnum } from 'Contracts/enums/PersonalLoan';
import { LenderEnum } from 'Contracts/enums/Lender';
import Env from '@ioc:Adonis/Core/Env';
import Customer from 'App/Models/Customer';
import { AuthenticationException } from '@adonisjs/auth/build/src/Exceptions/AuthenticationException';

export type CreatePersonalLoanLeadRequestType = {
  lenderId?: LenderEnum;
};

export type PersonalLoanLeadResponseType = {
  personalLoanLeadId: string;
  redirectUrl: string;
};

class PersonalLoanLeadService {
  private getMoneyControlRedirectUrl(personalLoanLeadId: string): string {
    const baseUrl = Env.get('MONEY_CONTROL_REDIRECT_URL');
    return `${baseUrl}?utm_source=credilio&utm_medium=${personalLoanLeadId}`;
  }

  public async createPersonalLoanLead(
    customerCode: string,
    payload: CreatePersonalLoanLeadRequestType,
  ): Promise<PersonalLoanLeadResponseType> {
    const customer = await Customer.findOneBy({ code: customerCode });
    if (!customer) {
      throw new AuthenticationException('Unauthorized access', 'E_UNAUTHORIZED_ACCESS');
    }
    const lenderId = payload?.lenderId;

    const personalLoanLead = await PersonalLoanLead.validateCreate({
      lenderId,
      customerId: customer.id,
      status: PersonalLoanLeadStatusEnum.INITIATED,
    });

    const redirectUrl = this.getMoneyControlRedirectUrl(personalLoanLead.id);

    return {
      personalLoanLeadId: personalLoanLead.id,
      redirectUrl,
    };
  }
}

export default new PersonalLoanLeadService();
