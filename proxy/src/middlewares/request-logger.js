'use strict';

const logger = require('../utils/logger');

/**
 * 访问日志中间件：请求结束时记录方法、路径、状态码、耗时、来源等信息。
 * 按状态码选择日志级别：5xx -> error，4xx -> warn，其余 -> info。
 */
module.exports = function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const status = res.statusCode;
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
    const log = req.log || logger;

    log[level](`${req.method} ${req.originalUrl} ${status}`, {
      method: req.method,
      url: req.originalUrl,
      status,
      durationMs: Number(durationMs.toFixed(1)),
      ip: req.ip,
      userAgent: req.get('user-agent'),
      contentLength: res.getHeader('content-length') ?? null,
    });
  });

  next();
};