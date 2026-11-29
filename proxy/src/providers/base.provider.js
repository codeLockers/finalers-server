'use strict';

const AppError = require('../utils/app-error');
const { joinUrl } = require('../utils/url');

const DEFAULT_TIMEOUT_MS = 300_000;

/** 可直接作为 fetch body 转发的原始数据（字符串 / Buffer / 字节数组）。 */
function isRawBody(body) {
  return (
    typeof body === 'string' ||
    Buffer.isBuffer(body) ||
    body instanceof Uint8Array ||
    body instanceof ArrayBuffer
  );
}

/**
 * 回传给客户端时需要丢弃的响应头：
 * - hop-by-hop 头由本次连接自行管理
 * - content-encoding / content-length 由 fetch 解码后已失效，不能原样透传
 */
const DROPPED_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
]);

/**
 * 上游 API 提供方基类。
 *
 * 每个平台（DeepSeek、OpenAI、...）继承本类，提供 name / baseUrl / apiKey，
 * 并按需覆盖 buildHeaders 等方法。新增平台只需实现一个子类，并在
 * providers/index.js 注册即可，路由与转发服务无需改动。
 */
class BaseProvider {
  constructor({
    name,
    baseUrl,
    apiKey = '',
    defaultHeaders = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = {}) {
    if (!name) throw new Error('BaseProvider: name is required');
    if (!baseUrl) throw new Error(`BaseProvider(${name}): baseUrl is required`);

    this.name = name;
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
    this.defaultHeaders = defaultHeaders;
    this.timeoutMs = timeoutMs;
  }

  /** 构造发往上游的请求头（鉴权等）。子类可覆盖以适配不同平台。 */
  buildHeaders(extra = {}) {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...this.defaultHeaders,
    };

    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    return { ...headers, ...extra };
  }

  /** 拼接上游完整 URL，如 resolveUrl('chat/completions')。 */
  resolveUrl(path = '') {
    return joinUrl(this.baseUrl, path);
  }

  /** 拼接上游完整 URL 并附带 query 参数。 */
  buildUrl(path = '', query) {
    const url = this.resolveUrl(path);
    if (!query) return url;

    const qs = new URLSearchParams(query).toString();
    return qs ? `${url}?${qs}` : url;
  }

  /**
   * 将请求转发到上游，返回原始 fetch Response（不解析、不改写）。
   * 调用方负责把 status / headers / body 原样透传给客户端。
   *
   * @param {string} path 相对路径，如 'models'、'chat/completions'
   * @param {{ method?: string, query?: object, body?: any, headers?: object }} options
   * @returns {Promise<Response>}
   */
  async forward(path = '', { method = 'POST', query, body, headers } = {}) {
    const url = this.buildUrl(path, query);

    const init = {
      method,
      headers: this.buildHeaders(headers),
    };

    // 仅在配置了超时（>0）时设置，避免中断长耗时的流式响应
    if (this.timeoutMs > 0) {
      init.signal = AbortSignal.timeout(this.timeoutMs);
    }

    const canHaveBody =
      body !== undefined && body !== null && method !== 'GET' && method !== 'HEAD';
    if (canHaveBody) {
      // 原始字节（如 multipart Buffer）直接透传，其余按 JSON 序列化
      init.body = isRawBody(body) ? body : JSON.stringify(body);
    }

    try {
      return await fetch(url, init);
    } catch (err) {
      throw new AppError(`[${this.name}] 上游请求失败: ${err.message}`, 502, {
        cause: err,
      });
    }
  }

  /** 该上游响应头是否可以原样回传（过滤 hop-by-hop 与失效头）。 */
  static shouldForwardResponseHeader(name) {
    return !DROPPED_RESPONSE_HEADERS.has(String(name).toLowerCase());
  }
}

module.exports = BaseProvider;