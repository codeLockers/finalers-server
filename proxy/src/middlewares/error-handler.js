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

  const message = status >= 500 ? 'Internal Server Error' : err.message;
  res.status(status).json(fail(status, message));
};