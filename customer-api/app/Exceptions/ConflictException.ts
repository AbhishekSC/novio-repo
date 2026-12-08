import BaseException from './BaseException';

export default class ConflictException extends BaseException {
  constructor(message: string, code = 'E_CONFLICT') {
    super(message, 409, code);
  }
}
