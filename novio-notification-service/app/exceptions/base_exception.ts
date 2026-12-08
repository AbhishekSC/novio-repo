import { Exception } from '@adonisjs/core/exceptions';
import { type HttpContext } from '@adonisjs/core/http';
import fs from 'node:fs';

export default abstract class BaseException extends Exception {
  constructor(
    message: string,
    status: number,
    public code: string,
    public meta?: Record<string, unknown>,
  ) {
    super(message, { status });
  }

  public async handle(error: this, { request, response }: HttpContext): Promise<void> {
    const path = request.file('file')?.tmpPath;
    if (path) {
      await fs.promises.unlink(path).catch(() => {
        /**
         * Empty function block to prevent unhandled error rejection
         * Comments to prevent unexpected empty arrow function eslint warning
         */
      });
    }

    response.status(error.status).send({ message: this.message, code: this.code, meta: this.meta });
  }
}
