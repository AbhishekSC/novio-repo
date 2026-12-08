import AppLogger from '#libraries/logger/logger';
import { type HttpContext } from '@adonisjs/core/http';
import emitter from '@adonisjs/core/services/emitter';

type LogEventOption = {
  error: Record<string, unknown>;
  ctx: HttpContext;
};

type LogObjectEventOptions = {
  error: Record<string, unknown>;
  context?: string;
  message: string;
};

type UpdateReportOptions = {
  mobile: number;
};

const LogListener = (): Promise<typeof import('#listeners/log_listener')> => import('#listeners/log_listener');

declare module '@adonisjs/core/types' {
  interface EventsList {
    'log': LogEventOption;
    'log-metric': Record<string, unknown>;
    'log-object': LogObjectEventOptions;
    'bureau:update_report': UpdateReportOptions;
  }
}

emitter.on('log-object', [LogListener, 'report']);
emitter.on('log', [LogListener, 'handle']);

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
