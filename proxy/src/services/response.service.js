'use strict';

const { Readable, Transform } = require('node:stream');
const BaseProvider = require('../providers/base.provider');

/**
 * 把上游响应归一化后写给客户端。
 *
 * - 4xx/5xx：统一为 { error: { type, message, code, provider } }
 * - SSE：逐行改写 data JSON（补充 provider），保留 event / id 等行
 * - JSON：解析后归一化（默认补充 provider）
 * - 其他（二进制，如 TTS 音频）：原样管道，并提供 X-Provider / X-Model 头
 *
 * 供应商差异由 provider.normalizeResponse / normalizeStreamEvent / normalizeError 承担。
 */

function forwardResponseHeaders(res, upstream) {
  upstream.headers.forEach((value, key) => {
    if (BaseProvider.shouldForwardResponseHeader(key)) {
      res.setHeader(key, value);
    }
  });
}

function isEventStream(contentType) {
  return contentType.includes('text/event-stream');
}

function isJson(contentType) {
  return contentType.includes('application/json') || contentType.includes('+json');
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * @param {import('express').Response} res
 * @param {Response} upstream 原始上游响应
 * @param {{
 *   provider: import('../providers/base.provider'),
 *   capability: string,
 *   model?: string,
 *   requestId?: string,
 * }} context
 */
async function sendNormalized(res, upstream, { provider, capability, model, requestId }) {
  const contentType = upstream.headers.get('content-type') || '';

  res.status(upstream.status);
  forwardResponseHeaders(res, upstream);
  res.setHeader('X-Provider', provider.name);
  if (model) res.setHeader('X-Model', String(model));
  if (requestId) res.setHeader('X-Request-Id', requestId);

  if (!upstream.body) {
    res.end();
    return;
  }

  // 上游错误：无论 content-type 都归一化
  if (upstream.status >= 400) {
    const text = await upstream.text();
    const json = parseJson(text);

    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.json(
      json !== undefined
        ? provider.normalizeError(capability, upstream.status, json)
        : {
            error: {
              type: 'upstream_error',
              message: text || `上游返回 HTTP ${upstream.status}`,
              code: upstream.status,
              provider: provider.name,
            },
          },
    );
    return;
  }

  // SSE：逐行归一化 data
  if (isEventStream(contentType)) {
    res.setHeader('content-type', 'text/event-stream; charset=utf-8');
    res.setHeader('cache-control', 'no-cache');
    res.setHeader('connection', 'keep-alive');

    Readable.fromWeb(upstream.body)
      .on('error', () => res.destroy())
      .pipe(new SseNormalizer(provider, capability, model))
      .pipe(res);
    return;
  }

  // JSON：解析后归一化
  if (isJson(contentType)) {
    const text = await upstream.text();
    const json = parseJson(text);

    if (json === undefined) {
      res.setHeader('content-type', contentType || 'application/json');
      res.end(text);
      return;
    }

    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.json(provider.normalizeResponse(capability, json));
    return;
  }

  // 二进制：原样管道
  Readable.fromWeb(upstream.body).on('error', () => res.destroy()).pipe(res);
}

/**
 * SSE 归一化：按行处理，跨 chunk 的未完成行先缓存。
 */
class SseNormalizer extends Transform {
  constructor(provider, capability, model) {
    super();
    this.provider = provider;
    this.capability = capability;
    this.model = model;
    this.buffer = '';
  }

  _transform(chunk, encoding, callback) {
    this.buffer += chunk.toString('utf8');

    let index;
    while ((index = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, index + 1);
      this.buffer = this.buffer.slice(index + 1);
      this.push(this.normalizeLine(line));
    }

    callback();
  }

  _flush(callback) {
    if (this.buffer) {
      this.push(this.normalizeLine(this.buffer));
    }
    callback();
  }

  normalizeLine(line) {
    const newline = line.endsWith('\n') ? '\n' : '';
    let content = newline ? line.slice(0, -1) : line;

    const cr = content.endsWith('\r') ? '\r' : '';
    if (cr) content = content.slice(0, -1);

    const match = content.match(/^data:\s?(.*)$/);
    if (!match) {
      return line;
    }

    const raw = match[1].trim();
    if (!raw || raw === '[DONE]') {
      return line;
    }

    try {
      const data = JSON.parse(raw);
      const normalized = this.provider.normalizeStreamEvent(this.capability, data, {
        model: this.model,
      });
      return `data: ${JSON.stringify(normalized)}${cr}${newline}`;
    } catch {
      return line;
    }
  }
}

module.exports = { sendNormalized };
