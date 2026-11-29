'use strict';

const { Readable } = require('node:stream');
const forwardService = require('../services/forward.service');
const BaseProvider = require('../providers/base.provider');

/**
 * 把上游 Response 原样透传给客户端：状态码 + 响应头 + 响应体。
 * 响应体以流式管道转发，因此 SSE（text/event-stream）也能逐块透传。
 */
function pipeUpstream(req, res, upstream, { provider, path }) {
  req.log?.debug('转发上游请求', {
    provider,
    method: req.method,
    path,
    upstreamStatus: upstream.status,
  });

  res.status(upstream.status);

  upstream.headers.forEach((value, key) => {
    if (BaseProvider.shouldForwardResponseHeader(key)) {
      res.setHeader(key, value);
    }
  });

  if (!upstream.body) {
    res.end();
    return;
  }

  const bodyStream = Readable.fromWeb(upstream.body);
  bodyStream.on('error', () => res.destroy());
  bodyStream.pipe(res);
}

/**
 * 通用转发：/api/proxy/:provider/*rest
 *   GET  /api/proxy/deepseek/models
 *   POST /api/proxy/deepseek/chat/completions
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

  pipeUpstream(req, res, upstream, { provider: req.params.provider, path });
}

/**
 * 生成「固定 provider + 固定上游路径」的转发处理器，
 * 用于 1:1 镜像某个官方接口（如 DeepSeek 的 POST /chat/completions）。
 */
function createForwardHandler(provider, path) {
  return async function handler(req, res) {
    const upstream = await forwardService.forward(provider, {
      method: req.method,
      path,
      query: req.query,
      body: req.body,
    });

    pipeUpstream(req, res, upstream, { provider, path });
  };
}

module.exports = { forward, createForwardHandler };