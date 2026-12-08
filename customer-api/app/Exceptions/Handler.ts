/*
|--------------------------------------------------------------------------
| Http Exception Handler
|--------------------------------------------------------------------------
|
| AdonisJs will forward all exceptions occurred during an HTTP request to
| the following class. You can learn more about exception handling by
| reading docs.
|
| The exception handler extends a base `HttpExceptionHandler` which is not
| mandatory, however it can do lot of heavy lifting to handle the errors
| properly.
|
*/

import Logger from '@ioc:Adonis/Core/Logger';
import HttpExceptionHandler from '@ioc:Adonis/Core/HttpExceptionHandler';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import Utils from 'App/Utils/Utils';
import Event from '@ioc:Adonis/Core/Event';
import newrelic from 'newrelic';

export default class ExceptionHandler extends HttpExceptionHandler {
  constructor() {
    super(Logger);
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  public async handle(error: any, ctx: HttpContextContract): Promise<any> {
    if (error?.constructor?.name === 'DatabaseError') {
      return ctx.response.status(500).send({ message: 'Oops! Something went wrong.', code: 'E_DB_ERROR' });
    } else if (error.code === 'E_REQUEST_ENTITY_TOO_LARGE') {
      const message = 'Uploaded file is too large, maximum file size is 25MB.';
      return ctx.response.status(422).send({ message, code: error.code });
    } else if (error.name === 'ThrottleException') {
      return ctx.response.tooManyRequests({ message: error.message, code: error.code });
    }

    if (error.messages) {
      error.messages = Utils.toSnakeCase(error.messages);
    }

    return super.handle(error, ctx);
  }

  // eslint-disable-next-line @typescript-eslint/explicit-module-boundary-types, @typescript-eslint/no-explicit-any
  public async report(error: any, ctx: HttpContextContract): Promise<void> {
    try {
      newrelic.noticeError(error);
    } catch (e) {}

    Event.emit('log', { error, ctx });
  }
}
