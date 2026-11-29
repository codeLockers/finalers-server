'use strict';

/**
 * Application configuration.
 *
 * Centralizes environment loading + defaults so that the rest of the app
 * never reads `process.env` directly. Add new settings here and validate them.
 */

require('dotenv').config();

/**
 * 解析模型别名配置（JSON 字符串），如：
 *   MODEL_ALIASES='{"my-chat":{"provider":"deepseek","model":"deepseek-flash"}}'
 * 非法配置时退化为空对象，避免启动失败。
 */
function parseModelAliases(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const env = process.env.NODE_ENV || 'development';

const config = {
  env,
  port: Number.parseInt(process.env.PORT, 10) || 3000,

  // 请求体大小上限（含图片 base64 的对话请求可能较大）
  bodyLimit: process.env.BODY_LIMIT || '25mb',

  // 上游请求超时（毫秒）；<= 0 表示不设超时（适合长耗时流式生成）
  upstream: {
    timeoutMs: Number(process.env.UPSTREAM_TIMEOUT_MS ?? 300000),
  },

  // 统一网关路由：provider 参数 > 模型前缀 > 别名 > 默认提供方
  routing: {
    defaultProvider: process.env.DEFAULT_PROVIDER || 'deepseek',
    aliases: parseModelAliases(process.env.MODEL_ALIASES),
  },

  // 原始透传通道 /api/proxy/*：默认仅开发环境启用，生产环境请勿开启
  rawProxy: {
    enabled:
      process.env.ENABLE_RAW_PROXY != null
        ? process.env.ENABLE_RAW_PROXY === 'true'
        : env === 'development',
  },

  // Upstream AI provider (DeepSeek)
  deepseek: {
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    baseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
  },

  log: {
    level: process.env.LOG_LEVEL || 'info', // debug | info | warn | error
    toFile: process.env.LOG_TO_FILE !== 'false', // 默认写文件
    dir: process.env.LOG_DIR || 'logs', // 相对于启动目录
  },
};

module.exports = config;