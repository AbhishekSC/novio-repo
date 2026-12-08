import { Exception } from '@adonisjs/core/exceptions';
import { HttpContext } from '@adonisjs/core/http';
import fs from 'node:fs';

export default abstract class BaseException extends Exception {
  constructor(
    message: string,
    status: number,
    public code: string,
    public meta?: Record<string, unknown>,
  ) {
    super(message, { status });

    const ctx = HttpContext.get();
    const path = ctx?.request?.file('file')?.tmpPath;
    if (path) {
      fs.promises.unlink(path).catch(() => {
        /**
         * Empty function block to prevent unhandled error rejection
         * Comments to prevent unexpected empty arrow function eslint warning
         */
      });
    }
  }

  public async handle(error: this, { response }: HttpContext): Promise<void> {
    response.status(error.status).send({ message: this.message, code: this.code, meta: this.meta });
  }
}
