'use strict';

const config = require('../config');

/**
 * Thin client for the upstream DeepSeek API.
 *
 * TODO: implement request signing (Authorization: Bearer <apiKey>), timeouts,
 * retries, and streaming responses. Use config.deepseek for credentials.
 */

async function chat(payload) {
  // TODO: call `${config.deepseek.baseUrl}/chat/completions`
  throw new Error('deepseekService.chat() is not implemented yet');
}

module.exports = { chat };