import BaseException from './BaseException';

export default class ForbiddenException extends BaseException {
  constructor(message: string, code = 'E_FORBIDDEN') {
    super(message, 403, code);
  }
}
