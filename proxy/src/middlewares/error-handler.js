'use strict';

const logger = require('../utils/logger');
const { fail, gatewayError } = require('../utils/response');

/**
 * 统一网关错误的 type 字段。
 */
function gatewayErrorType(status) {
  if (status === 404) return 'unknown_provider';
  if (status === 501) return 'unsupported_capability';
  if (status === 502) return 'upstream_unreachable';
  if (status >= 500) return 'gateway_error';
  return 'invalid_request';
}

/**
 * Centralized Express error handler. Must be the last middleware registered.
 * 记录结构化错误日志（含 requestId、堆栈），并返回统一错误结构。
 *
 * /v1 统一网关返回 { error: { type, message, code, provider } }，
 * 其余业务接口返回 { code, message, data }。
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

  if (req.path === '/v1' || req.path.startsWith('/v1/')) {
    res.status(status).json(
      gatewayError({
        type: gatewayErrorType(status),
        message,
        code: status,
        provider: err.provider || null,
      }),
    );
    return;
  }

  res.status(status).json(fail(status, message));
};