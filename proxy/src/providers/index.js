'use strict';

const DeepSeekProvider = require('./deepseek.provider');

/**
 * 提供方注册表：平台标识 -> 创建函数。
 *
 * 新增平台（如 openai、anthropic）时，只需：
 *   1. 新建 providers/<name>.provider.js 继承 BaseProvider
 *   2. 在下方 registry 中登记一行
 * 路由 /api/proxy/:provider/* 与 forwardService 会自动识别。
 */
const registry = {
  deepseek: () => new DeepSeekProvider(),
};

// provider 无状态，实例可在进程内复用
const instances = new Map();

/**
 * 获取提供方实例（带缓存）。未知平台抛出 404。
 * @param {string} name 平台标识，如 'deepseek'
 */
function getProvider(name) {
  const factory = registry[name];
  if (!factory) {
    const error = new Error(`未知的提供方: ${name}`);
    error.status = 404;
    error.provider = name;
    throw error;
  }

  if (!instances.has(name)) {
    instances.set(name, factory());
  }

  return instances.get(name);
}

/** 已注册的平台标识列表。 */
function listProviders() {
  return Object.keys(registry);
}

module.exports = { getProvider, listProviders };