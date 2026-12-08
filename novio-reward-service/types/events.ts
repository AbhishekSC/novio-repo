import { type HttpContext } from '@adonisjs/core/http';

type LogEventOption = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error: any;
  ctx: HttpContext;
};

type LogObjectEventOptions = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  error: any;
  context?: string;
  message: string;
};

type UpdateReportOptions = {
  mobile: number;
  // source: RequestSourceEnum;
};

declare module '@adonisjs/core/types' {
  interface EventsList {
    'log': LogEventOption;
    'log-metric': Record<string, unknown>;
    'log-object': LogObjectEventOptions;

    'bureau:update_report': UpdateReportOptions;
  }
}
