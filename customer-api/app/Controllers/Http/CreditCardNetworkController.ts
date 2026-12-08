import CreditCardNetworkService from 'App/Services/CreditCardNetworkService';
import { CreditCardNetworkResponseType } from 'Contracts/types/CreditCardNetwork';

export default class CreditCardNetworkController {
  public async getAllCreditCardNetworks(): Promise<CreditCardNetworkResponseType[]> {
    return CreditCardNetworkService.getAllActiveCardNetworks();
  }
}
