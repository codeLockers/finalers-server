'use strict';

const routingService = require('../services/routing.service');
const forwardService = require('../services/forward.service');
const { sendNormalized } = require('../services/response.service');
const { getProvider } = require('../providers');
const { buildUpstreamHeaders } = require('./proxy.controller');

/** 是否为可读取 model 字段的普通 JSON 对象（multipart 的 Buffer 不算）。 */
function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Buffer.isBuffer(value) &&
    !Array.isArray(value)
  );
}

/**
 * 生成「能力」处理器：对外路径与供应商解耦。
 *
 * 由 routingService 选择 provider（provider 参数 / 模型前缀 / 别名 / 默认），
 * 再由 forwardService 转发到该 provider 该能力对应的上游路径，
 * 最后通过 response.service 归一化响应（统一补充 provider、错误结构等）。
 *
 * @param {string} capability 能力标识，如 'chat'、'ocr'
 * @param {{ subPath?: string|((req: import('express').Request) => string) }} [options]
 *   subPath 用于带路径参数的接口（如 /v1/files/:fileId -> files/:fileId）
 */
function createCapabilityHandler(capability, { subPath } = {}) {
  return async function handler(req, res) {
    const route = routingService.resolve(req);
    const resolvedSubPath = typeof subPath === 'function' ? subPath(req) : subPath;

    const upstream = await forwardService.forwardCapability(route.provider, capability, {
      method: req.method,
      query: route.query,
      body: route.body,
      headers: buildUpstreamHeaders(req),
      subPath: resolvedSubPath,
    });

    await sendNormalized(res, upstream, {
      provider: getProvider(route.provider),
      capability,
      model: isPlainObject(route.body) ? route.body.model : undefined,
      requestId: req.id,
    });
  };
}

module.exports = { createCapabilityHandler };
