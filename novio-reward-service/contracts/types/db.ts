export type JSON<T> = T extends object ? { [K in keyof T]: JSON<T[K]> } : T;

export enum CronProcessLogStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
}
