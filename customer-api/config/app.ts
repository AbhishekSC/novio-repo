import Env from '@ioc:Adonis/Core/Env';
import type { ServerConfig } from '@ioc:Adonis/Core/Server';
import type { LoggerConfig } from '@ioc:Adonis/Core/Logger';
import type { ProfilerConfig } from '@ioc:Adonis/Core/Profiler';
import type { ValidatorConfig } from '@ioc:Adonis/Core/Validator';

export const appKey: string = Env.get('APP_KEY');

export const http: ServerConfig = {
  useAsyncLocalStorage: true,
  allowMethodSpoofing: false,
  subdomainOffset: 2,
  generateRequestId: false,
  trustProxy: () => true,
  etag: false,
  jsonpCallbackName: 'callback',
  cookie: {},
  forceContentNegotiationTo: 'application/json',
};

export const logger: LoggerConfig = {
  name: Env.get('APP_NAME'),
  enabled: true,
  level: Env.get('LOG_LEVEL', 'info'),
  prettyPrint: false,
  timestamp: 'iso',
};

export const profiler: ProfilerConfig = {
  enabled: true,
  blacklist: [],
  whitelist: [],
};

export const validator: ValidatorConfig = {};
