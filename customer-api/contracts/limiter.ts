import type limiterConfig from '../config/limiter';

declare module '@adonisjs/limiter/build/services/index' {
  type Config = (typeof limiterConfig)['stores'];

  // eslint-disable-next-line @typescript-eslint/no-empty-interface
  export interface LimiterStores extends Config {}
}
