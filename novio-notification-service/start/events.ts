import AppLogger from '#libraries/logger/app_logger/index';
import emitter from '@adonisjs/core/services/emitter';
import { type Level } from '@adonisjs/core/types/logger';

const LogListener = (): Promise<typeof import('#listeners/log_listener')> => import('#listeners/log_listener');

type LogObjectEventOptions = {
  error: Record<string, unknown>;
  context?: string;
  message: string;
  level?: Level;
};

declare module '@adonisjs/core/types' {
  interface EventsList {
    'log-metric': Record<string, unknown>;
    'log-object': LogObjectEventOptions;
  }
}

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
