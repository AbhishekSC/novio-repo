import BaseException from './base_exception.js';

export default class AuthorizationException extends BaseException {
  constructor(message: string, code = 'E_UNAUTHORIZED_ACCESS') {
    super(message, 401, code);
  }
}
