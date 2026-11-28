'use strict';

const logger = require('../utils/logger');

/**
 * Basic request logging middleware. Logs method, path, status and duration.
 * TODO: swap for a structured logger (pino / morgan) if needed.
 */
module.exports = function requestLogger(req, res, next) {
  const start = Date.now();

  res.on('finish', () => {
    logger.info(
      `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`,
    );
  });

  next();
};