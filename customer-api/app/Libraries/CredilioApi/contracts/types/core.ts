export type CredilioApiResponseType<T> = {
  success: boolean;
  data?: T;
  message?: string;
};
