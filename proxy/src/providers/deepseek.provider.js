'use strict';

const BaseProvider = require('./base.provider');
const config = require('../config');

/**
 * DeepSeek 提供方。
 *
 * DeepSeek 的 API 与 OpenAI 兼容，默认 baseUrl 为 https://api.deepseek.com/。
 * 通用转发逻辑继承自 BaseProvider；如需平台特有处理（特殊 header、模型映射、
 * 限流策略等），在此覆盖对应方法。
 */
class DeepSeekProvider extends BaseProvider {
  constructor() {
    super({
      name: 'deepseek',
      baseUrl: config.deepseek.baseUrl,
      apiKey: config.deepseek.apiKey,
      timeoutMs: config.upstream.timeoutMs,
    });
  }

  // TODO: 如需 DeepSeek 专属逻辑，在此覆盖 buildHeaders / forward 等。
}

module.exports = DeepSeekProvider;