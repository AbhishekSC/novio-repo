import AppLogger from '#libraries/logger/logger';
import emitter from '@adonisjs/core/services/emitter';

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const LogListener = () => import('#listeners/log_listener');

emitter.on('log-object', [LogListener, 'handle']);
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
