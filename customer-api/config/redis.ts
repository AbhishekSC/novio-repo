/**
 * Config source: https://git.io/JemcF
 *
 * Feel free to let us know via PR, if you find something broken in this config
 * file.
 */

import Env from '@ioc:Adonis/Core/Env';
import { redisConfig } from '@adonisjs/redis/build/config';

/*
|--------------------------------------------------------------------------
| Redis configuration
|--------------------------------------------------------------------------
|
| Following is the configuration used by the Redis provider to connect to
| the redis server and execute redis commands.
|
| Do make sure to pre-define the connections type inside `contracts/redis.ts`
| file for AdonisJs to recognize connections.
|
| Make sure to check `contracts/redis.ts` file for defining extra connections
*/
export default redisConfig({
  connection: Env.get('REDIS_CONNECTION', 'cluster') as 'cluster' | 'primary' | 'replica',

  connections: {
    /*
    |--------------------------------------------------------------------------
    | The default connection
    |--------------------------------------------------------------------------
    |
    | The main connection you want to use to execute redis commands. The same
    | connection will be used by the session provider, if you rely on the
    | redis driver.
    |
    */
    cluster: {
      clusters: [{ host: Env.get('REDIS_HOST', '127.0.0.1'), port: Env.get('REDIS_PORT', 6379) }],
      clusterOptions: {
        scaleReads: 'all',
        slotsRefreshTimeout: 1000,
        slotsRefreshInterval: 1000 * 5,
      },
      db: 1,
      keyPrefix: '',
      healthCheck: true,
    },

    primary: {
      host: Env.get('REDIS_HOST', '127.0.0.1'),
      port: Env.get('REDIS_PORT', 6379),
      password: Env.get('REDIS_PASSWORD', ''),
      db: 1,
      keyPrefix: '',
      healthCheck: true,
    },
    replica: {
      host: Env.get('REDIS_REPLICA_HOST', '127.0.0.1'),
      port: Env.get('REDIS_REPLICA_PORT', 6379),
      password: Env.get('REDIS_REPLICA_PASSWORD', ''),
      db: 1,
      keyPrefix: '',
      healthCheck: true,
    },
  },
});
