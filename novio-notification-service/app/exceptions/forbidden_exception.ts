import BaseException from './base_exception.js';

export default class ForbiddenException extends BaseException {
  constructor(message: string, code = 'E_FORBIDDEN') {
    super(message, 403, code);
  }
}
