'use strict';

const { Readable } = require('node:stream');
const forwardService = require('../services/forward.service');
const BaseProvider = require('../providers/base.provider');

/**
 * 转发控制器：把请求交给 forwardService，拿到原始上游 Response 后
 * 原样回传（状态码 + 响应头 + 响应体），不做任何包装或改写。
 *
 * 路由形态：/api/proxy/:provider/*rest
 *   例：GET /api/proxy/deepseek/models
 *       POST /api/proxy/deepseek/chat/completions
 */
async function forward(req, res) {
  // express 5 命名通配段 *rest 是数组（如 ['chat','completions']），需拼回路径
  const rest = req.params.rest;
  const path = Array.isArray(rest) ? rest.join('/') : rest || '';

  const upstream = await forwardService.forward(req.params.provider, {
    method: req.method,
    path,
    query: req.query,
    body: req.body,
  });

  // 原样回传状态码
  res.status(upstream.status);

  // 原样回传响应头（过滤 hop-by-hop 与 fetch 解码后失效的头）
  upstream.headers.forEach((value, key) => {
    if (BaseProvider.shouldForwardResponseHeader(key)) {
      res.setHeader(key, value);
    }
  });

  // 原样回传响应体（流式管道，Body 为空时直接结束）
  if (!upstream.body) {
    res.end();
    return;
  }

  const bodyStream = Readable.fromWeb(upstream.body);
  bodyStream.on('error', () => res.destroy());
  bodyStream.pipe(res);
}

module.exports = { forward };