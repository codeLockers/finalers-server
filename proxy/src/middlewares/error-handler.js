'use strict';

const logger = require('../utils/logger');
const { fail } = require('../utils/response');

/**
 * Centralized Express error handler. Must be the last middleware registered.
 * TODO: map known error types (AppError, validation errors...) to status codes.
 */
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;

  if (status >= 500) {
    logger.error(err.stack || err.message);
  }

  // 受控的 AppError 消息可透出；未预期的 5xx 统一为通用文案，避免泄露内部细节
  const isAppError = err.name === 'AppError';
  const message =
    status >= 500 && !isAppError ? 'Internal Server Error' : err.message;
  res.status(status).json(fail(status, message));
};