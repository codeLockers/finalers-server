'use strict';

const { randomUUID } = require('node:crypto');
const logger = require('../utils/logger');

/**
 * 为每个请求分配唯一 ID（优先沿用客户端传入的 X-Request-Id），
 * 写回响应头，并挂载请求级 logger（req.log）用于日志串联。
 */
module.exports = function requestId(req, res, next) {
  req.id = req.get('x-request-id') || randomUUID();
  res.setHeader('X-Request-Id', req.id);
  req.log = logger.child({ requestId: req.id });
  next();
};