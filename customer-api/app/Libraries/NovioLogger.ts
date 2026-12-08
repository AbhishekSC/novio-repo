import Env from '@ioc:Adonis/Core/Env';
import fs from 'fs';
import path from 'path';
import Application from '@ioc:Adonis/Core/Application';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import axios, { AxiosRequestConfig } from 'axios';
import Logger from '@ioc:Adonis/Core/Logger';
import Utils from 'App/Utils/Utils';
import _ from 'lodash';

export default class NovioLogger {
  public static path(): string {
    return path.join(Application.appRoot, 'logs').replace('/build', '');
  }

  public static file(): string {
    return path.join(this.path(), 'app.log');
  }

  public static getLogStream(): fs.WriteStream {
    if (!fs.existsSync(NovioLogger.path())) {
      fs.mkdirSync(NovioLogger.path());
    }
    return fs.createWriteStream(NovioLogger.file());
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  public static async log(error: any, { request, response, auth }: HttpContextContract): Promise<void> {
    const startTime = request.startTime || BigInt(0);
    const ms = Number(process.hrtime.bigint() - startTime) / 1000000;
    const url = request.url();
    const method = request.method();
    const ip = request.ip();
    const statusCode = response.getStatus();
    const customerId = auth?.user?.id;
    const headers = request.headers();
    const body = request.body() || {};
    delete headers.authorization;
    delete headers['x-api-key'];

    await this.logObject(
      { ip, url, method, userId: customerId, statusCode, ms, error, headers, body, context: 'http-request' },
      'http-request',
    );
  }

  public static async logObject(object: Record<string, unknown>, message: string): Promise<void> {
    const { error } = object;
    Logger.log(NovioLogger.getLogLevel((object?.statusCode as number) || 500), _.omit(object, ['body']), message);
    try {
      object.error = this.getErrorObject(error, true);
      await NovioLogger.sendToLms(object);
    } catch (e) {
      Logger.log(NovioLogger.getLogLevel(500), { error: e, context: 'lms' }, 'server');
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static getErrorObject(error: any, stack = false): any {
    if (!error) {
      return error;
    }
    const errorObject = {} as Error & { code: string; messages: [] };
    errorObject.message = error?.message;
    if (error?.messages) {
      errorObject.messages = error.messages;
    }
    errorObject.code = error?.code;
    if (stack) {
      errorObject.stack = error?.stack;
    }
    return errorObject;
  }

  public static getLogLevel(statusCode: number): string {
    if (statusCode < 400) {
      return 'info';
    }
    if (statusCode >= 400 && statusCode < 500) {
      return 'warn';
    }
    return 'error';
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  public static async sendToLms(message: any): Promise<void> {
    if (!Utils.isProduction()) {
      return;
    }

    const requestConfig: AxiosRequestConfig = {
      method: 'POST',
      url: 'https://log-api.newrelic.com/log/v1',
      data: {
        ...message,
        env: Env.get('NODE_ENV'),
        project: Env.get('PROJECT_NAME'),
      },
      headers: {
        'Content-Type': 'application/json',
        'X-License-Key': Env.get('NEW_RELIC_LICENSE_KEY'),
      },
    };

    await axios.request(requestConfig);
  }
}
