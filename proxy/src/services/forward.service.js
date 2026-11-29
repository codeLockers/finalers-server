'use strict';

const { getProvider } = require('../providers');

/**
 * 通用转发服务：根据平台标识选择 provider，把请求转发到对应上游。
 *
 * 该层与具体平台无关，平台差异全部由 providers/*.provider.js 承担。
 * 后续新增平台时无需修改本文件。
 *
 * @param {string} providerName 平台标识，如 'deepseek'
 * @param {{
 *   method?: string,
 *   path?: string,
 *   query?: object,
 *   body?: any,
 *   headers?: object,
 * }} upstreamRequest 待转发的上游请求描述
 * @returns {Promise<Response>} 原始上游响应
 */
async function forward(providerName, upstreamRequest = {}) {
  const provider = getProvider(providerName);

  return provider.forward(upstreamRequest.path || '', {
    method: upstreamRequest.method,
    query: upstreamRequest.query,
    body: upstreamRequest.body,
    headers: upstreamRequest.headers,
  });
}

/**
 * 按「能力」转发：先取该 provider 的能力路径，再拼接子路径转发。
 *
 * @param {string} providerName 平台标识，如 'deepseek'
 * @param {string} capability 能力标识，如 'chat'、'ocr'
 * @param {{
 *   method?: string,
 *   query?: object,
 *   body?: any,
 *   headers?: object,
 *   subPath?: string,
 * }} [upstreamRequest]
 * @returns {Promise<Response>} 原始上游响应
 */
async function forwardCapability(providerName, capability, upstreamRequest = {}) {
  const provider = getProvider(providerName);
  const basePath = provider.resolveEndpoint(capability);
  const subPath = upstreamRequest.subPath
    ? `/${String(upstreamRequest.subPath).replace(/^\/+/, '')}`
    : '';

  return provider.forward(`${basePath}${subPath}`, {
    method: upstreamRequest.method,
    query: upstreamRequest.query,
    body: upstreamRequest.body,
    headers: upstreamRequest.headers,
  });
}

module.exports = { forward, forwardCapability };