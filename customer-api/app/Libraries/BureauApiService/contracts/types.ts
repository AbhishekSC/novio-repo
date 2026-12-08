export type BureauApiResponseType<T> = {
  success: boolean;
  data?: T;
  message?: string;
};
