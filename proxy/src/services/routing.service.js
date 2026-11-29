'use strict';

const config = require('../config');
const { listProviders } = require('../providers');

/** 是否为可增删字段的普通 JSON 对象（multipart 的 Buffer 不算）。 */
function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Buffer.isBuffer(value) &&
    !Array.isArray(value)
  );
}

/** 解析 `provider/model` 前缀；仅当前缀是已注册平台时才生效。 */
function parseModelPrefix(model, providers) {
  if (typeof model !== 'string') return null;

  const slash = model.indexOf('/');
  if (slash <= 0) return null;

  const prefix = model.slice(0, slash);
  if (!providers.includes(prefix)) return null;

  return { provider: prefix, model: model.slice(slash + 1) };
}

/**
 * 根据请求解析目标提供方，并清理网关控制字段。
 *
 * 优先级：显式 provider（query / header / body）> 模型前缀 > 模型别名 > 默认提供方。
 *
 * - `provider` 是网关控制字段，转发上游前会从 query / body 中移除；
 * - 模型前缀 / 别名会改写为上游真实模型名。
 *
 * @param {import('express').Request} req
 * @returns {{ provider: string, query: object, body: any }}
 */
function resolve(req) {
  const providers = listProviders();
  const query = { ...req.query };
  const body = isPlainObject(req.body) ? { ...req.body } : req.body;

  const explicitProvider =
    query.provider ||
    req.headers['x-provider'] ||
    (isPlainObject(body) ? body.provider : undefined);

  delete query.provider;
  if (isPlainObject(body)) delete body.provider;

  const publicModel = isPlainObject(body) ? body.model : undefined;
  const prefix = parseModelPrefix(publicModel, providers);
  const alias =
    typeof publicModel === 'string' && Object.hasOwn(config.routing.aliases, publicModel)
      ? config.routing.aliases[publicModel]
      : undefined;

  let provider;
  if (explicitProvider) {
    provider = String(explicitProvider);
  } else if (prefix) {
    provider = prefix.provider;
  } else if (alias?.provider) {
    provider = alias.provider;
  } else {
    provider = config.routing.defaultProvider;
  }

  if (isPlainObject(body) && typeof publicModel === 'string') {
    if (prefix && prefix.provider === provider) {
      body.model = prefix.model;
    } else if (alias?.provider === provider && alias.model) {
      body.model = alias.model;
    }
  }

  return { provider, query, body };
}

module.exports = { resolve };
