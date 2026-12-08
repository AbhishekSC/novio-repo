import { type HttpContext } from '@adonisjs/core/http';

type LogEventOption = {
  error: Record<string, unknown>;
  ctx: HttpContext;
};

type LogObjectEventOptions = {
  error: Record<string, unknown>;
  context?: string;
  message: string;
};

declare module '@adonisjs/core/types' {
  interface EventsList {
    'log': LogEventOption;
    'log-metric': Record<string, unknown>;
    'log-object': LogObjectEventOptions;
  }
}
