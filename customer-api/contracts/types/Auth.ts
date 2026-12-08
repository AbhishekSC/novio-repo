import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';

export type AuthTokenResponseType = {
  type: string;
  token: string;
  screen: RegistrationScreenEnum | null;
};
