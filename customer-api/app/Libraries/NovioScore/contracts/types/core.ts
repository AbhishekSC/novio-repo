export type NovioApiResponseType<T> = {
  success: boolean;
  data?: T;
  message?: string;
};
