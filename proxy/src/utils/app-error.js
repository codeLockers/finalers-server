'use strict';

/**
 * Application-level error that carries an HTTP status code so the centralized
 * error handler can respond correctly.
 */
class AppError extends Error {
  constructor(message, status = 500, options = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    if (options.cause) {
      this.cause = options.cause;
    }
    Error.captureStackTrace?.(this, AppError);
  }
}

module.exports = AppError;