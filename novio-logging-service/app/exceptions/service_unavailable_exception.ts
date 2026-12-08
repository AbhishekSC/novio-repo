import BaseException from './base_exception.js';

export default class ServiceUnavailableException extends BaseException {
  constructor(message: string, code = 'E_SERVICE_UNAVAILABLE', meta?: Record<string, unknown>) {
    super(message, 503, code, meta);
  }
}
