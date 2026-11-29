'use strict';

const { Router } = require('express');
const { createForwardHandler } = require('../controllers/proxy.controller');
const asyncHandler = require('../middlewares/async-handler');

/**
 * DeepSeek 对话补全接口（1:1 镜像官方 POST /chat/completions）。
 *
 * - 请求体 / 响应与官方完全一致（非流式 JSON 或 stream=true 的 SSE）
 * - 服务端自动注入 Authorization: Bearer <DEEPSEEK_API_KEY>
 * - 纯透传，不套用 { code, message, data }
 */
const router = Router();

router.post(
  '/chat/completions',
  asyncHandler(createForwardHandler('deepseek', 'chat/completions')),
);

module.exports = router;