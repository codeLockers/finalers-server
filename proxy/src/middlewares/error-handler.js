'use strict';

const logger = require('../utils/logger');
const { fail } = require('../utils/response');

/**
 * Centralized Express error handler. Must be the last middleware registered.
 * 记录结构化错误日志（含 requestId、堆栈），并返回统一错误结构。
 */
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  const log = req.log || logger;

  const meta = {
    status,
    method: req.method,
    url: req.originalUrl,
    errName: err.name,
  };

  if (status >= 500) {
    log.error(err.message || 'Internal Server Error', { ...meta, stack: err.stack });
  } else {
    log.warn(err.message || 'Request Error', meta);
  }

  // 受控的 AppError 消息可透出；未预期的 5xx 统一为通用文案，避免泄露内部细节
  const isAppError = err.name === 'AppError';
  const message =
    status >= 500 && !isAppError ? 'Internal Server Error' : err.message;
  res.status(status).json(fail(status, message));
};