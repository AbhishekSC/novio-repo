// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const LogListener = () => import('#listeners/log_listener');
import AppLogger from '#libraries/logger/logger';
import emitter from '@adonisjs/core/services/emitter';

emitter.on('log-object', [LogListener, 'report']);
emitter.on('log-metric', [LogListener, 'metric']);

emitter.onError(async (event, error): Promise<void> => {
  await AppLogger.logObject(
    {
      error: JSON.stringify(error, Object.getOwnPropertyNames(error)),
      event,
      context: 'event-error',
    },
    'event-error',
    'error',
  );
});
