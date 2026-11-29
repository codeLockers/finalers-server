'use strict';

/**
 * Application configuration.
 *
 * Centralizes environment loading + defaults so that the rest of the app
 * never reads `process.env` directly. Add new settings here and validate them.
 */

require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT, 10) || 3000,

  // 请求体大小上限（含图片 base64 的对话请求可能较大）
  bodyLimit: process.env.BODY_LIMIT || '25mb',

  // 上游请求超时（毫秒）；<= 0 表示不设超时（适合长耗时流式生成）
  upstream: {
    timeoutMs: Number(process.env.UPSTREAM_TIMEOUT_MS ?? 300000),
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