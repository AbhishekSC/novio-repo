import { limiterConfig } from '@adonisjs/limiter/build/config';
import Env from '@ioc:Adonis/Core/Env';

export default limiterConfig({
  default: 'redis',
  stores: {
    redis: {
      client: 'redis',
      connectionName: Env.get('REDIS_CONNECTION', 'local'),
    },
  },
});
