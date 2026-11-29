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
 * 需要原样透传给上游的客户端请求头（鉴权头由 provider 注入，不在此列）。
 *
 * - multipart/form-data：必须保留 boundary，否则上游无法解析
 * - application/json：保留 charset 等参数
 * - Accept：透传 SSE（text/event-stream）等语义，保持 1:1 行为
 * - anthropic-beta：Messages / Files API 的兼容开关（如 files-api-2025-04-14）
 */
function buildUpstreamHeaders(req) {
  const headers = {};
  const contentType = req.headers['content-type'];

  if (
    contentType &&
    (contentType.startsWith('multipart/') ||
      contentType.startsWith('application/json'))
  ) {
    headers['Content-Type'] = contentType;
  }

  if (req.headers.accept) {
    headers.Accept = req.headers.accept;
  }

  if (req.headers['anthropic-beta']) {
    headers['anthropic-beta'] = req.headers['anthropic-beta'];
  }

  return headers;
}

/**
 * 生成「固定 provider + 固定上游路径」的转发处理器，
 * 用于 1:1 镜像某个官方接口（如 DeepSeek 的 POST /chat/completions）。
 *
 * path 可以是字符串，也可以是 (req) => string，用于路径含参数的接口，
 * 如 GET /files/:fileId -> `files/${req.params.fileId}`。
 */
function createForwardHandler(provider, path) {
  const resolvePath = typeof path === 'function' ? path : () => path;

  return async function handler(req, res) {
    const upstreamPath = resolvePath(req);

    const upstream = await forwardService.forward(provider, {
      method: req.method,
      path: upstreamPath,
      query: req.query,
      body: req.body,
      headers: buildUpstreamHeaders(req),
    });

    pipeUpstream(req, res, upstream, { provider, path: upstreamPath });
  };
}

module.exports = { forward, createForwardHandler };