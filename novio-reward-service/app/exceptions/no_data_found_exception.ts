import BaseException from './base_exception.js';

export default class NoDataFoundException extends BaseException {
  constructor(message: string, code = 'E_NO_DATA_FOUND', meta?: Record<string, unknown>) {
    super(message, 404, code, meta);
  }
}
