'use strict';

const { fail, gatewayError } = require('../utils/response');

/**
 * 404 handler for unmatched routes. Registered just before the error handler.
 *
 * /v1 统一网关使用 { error: { ... } } 结构，其余业务接口保持统一结构。
 */
module.exports = function notFound(req, res) {
  const status = 404;
  const message = `Not found: ${req.method} ${req.originalUrl}`;

  if (req.path === '/v1' || req.path.startsWith('/v1/')) {
    res.status(status).json(gatewayError({ type: 'not_found', message, code: status }));
    return;
  }

  res.status(status).json(fail(status, message));
};