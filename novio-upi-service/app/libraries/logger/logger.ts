import fs from 'node:fs';
import path from 'node:path';
import _ from 'lodash';
import app from '@adonisjs/core/services/app';
import { Logger } from '@adonisjs/core/logger';
import env from '#start/env';
import { type Level } from '@adonisjs/core/types/logger';
import { type HttpContext } from '@adonisjs/core/http';
import CommonHelper from '#helpers/common';

const logger = new Logger({ enabled: true });

const SENSITIVE_HEADERS = ['authorization', 'x-api-key'] as const;
const SENSITIVE_BODY_FIELDS = ['report', 'reportRaw'] as const;
const LMS_ENDPOINT = 'https://log-api.newrelic.com/log/v1';

export default class AppLogger {
  public static logDir(): string {
    return path.join(app.factoriesPath(), 'logs').replace('/build', '');
  }

  public static file(): string {
    return path.join(this.logDir(), 'app.log');
  }

  public static getLogStream(): fs.WriteStream {
    fs.mkdirSync(this.logDir(), { recursive: true });
    return fs.createWriteStream(this.file());
  }

  public static async log(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    error: any,
    { request, response }: HttpContext,
  ): Promise<void> {
    const headers = { ...request.headers() };

    for (const key of SENSITIVE_HEADERS) {
      delete headers[key];
    }

    const startTime = (request as typeof request & { startTime?: bigint }).startTime ?? BigInt(0);

    await this.logObject(
      {
        ip: request.ip(),
        url: request.url(),
        method: request.method(),
        statusCode: response.getStatus(),
        ms: Number(process.hrtime.bigint() - startTime) / 1_000_000,
        error,
        headers,
        body: _.omit(request.body() ?? {}, SENSITIVE_BODY_FIELDS),
        context: 'http-request',
        source: headers['source'],
      },
      'http-request',
      'info',
    );
  }

  public static async logObject(object: Record<string, unknown>, message: string, level: Level): Promise<void> {
    const logLevel = typeof object.statusCode === 'number' ? this.getLogLevel(object.statusCode) : level;

    logger.log(logLevel, _.omit(object, ['body']), message);

    try {
      await this.sendToLms({
        ...object,
        error: this.normalizeError(object.error, true),
      });
    } catch (e) {
      logger.log('error', { error: e, context: 'lms' }, 'server');
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static normalizeError(error: any, includeStack = false): any {
    if (!error) {
      return error;
    }

    return {
      message: error?.message,
      code: error?.code,
      ...(error?.messages && { messages: error.messages }),
      ...(includeStack && { stack: error?.stack }),
    };
  }

  public static getLogLevel(statusCode: number): Level {
    if (statusCode < 400) {
      return 'info';
    }
    if (statusCode < 500) {
      return 'warn';
    }
    return 'error';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static async sendToLms(message: any): Promise<void> {
    if (!CommonHelper.isProduction()) {
      return;
    }

    const res = await fetch(LMS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-License-Key': env.get('NEW_RELIC_LICENSE_KEY'),
      },
      body: JSON.stringify({
        ...message,
        env: env.get('NODE_ENV'),
        project: env.get('PROJECT_NAME'),
      }),
    });

    if (!res.ok) {
      throw new Error(`LMS responded with ${res.status} ${res.statusText}`);
    }
  }
}
