'use strict';

const express = require('express');
const { Router } = require('express');
const { createForwardHandler } = require('../controllers/proxy.controller');
const asyncHandler = require('../middlewares/async-handler');
const config = require('../config');

/**
 * DeepSeek 官方 API 1:1 镜像，挂载在 `/deepseek` 前缀下。
 *
 * 每个路由都原样转发到 `https://api.deepseek.com<上游路径>`：
 * 状态码 / 响应头 / 响应体（含 SSE 与二进制音频）原样透传，
 * 鉴权由服务端注入 `Authorization: Bearer <DEEPSEEK_API_KEY>`，客户端无需传 key。
 *
 * 例如：本服务 `POST /deepseek/chat/completions` -> 上游 `POST /chat/completions`。
 * 按平台区分前缀，便于后续接入 OpenAI 等其他提供方。
 *
 * 上游路径以官方文档为准：https://api-docs.deepseek.com/
 */
const router = Router();

/**
 * 原样接收 multipart/form-data 请求体（Files 上传、OCR、ASR），
 * 保留原始字节与 boundary，再整体透传给上游。
 */
const rawMultipart = express.raw({
  type: 'multipart/form-data',
  limit: config.bodyLimit,
});

/**
 * 注册一个镜像路由。
 *
 * @param {string} method HTTP 方法
 * @param {string} path 本服务对外路径
 * @param {string|Function} [upstreamPath=path] 上游相对路径（默认与对外路径一致）
 * @param {...Function} middlewares 该路由专属中间件（如 rawMultipart）
 */
function mirror(method, path, upstreamPath = path, ...middlewares) {
  router[method.toLowerCase()](
    path,
    ...middlewares,
    asyncHandler(createForwardHandler('deepseek', upstreamPath)),
  );
}

// 对话补全 / Responses / Messages（Anthropic 兼容） / FIM 补全（Beta）
mirror('POST', '/chat/completions');
mirror('POST', '/responses');
mirror('POST', '/anthropic/v1/messages');
mirror('POST', '/beta/completions');

// 模型列表 / 账户余额
mirror('GET', '/models');
mirror('GET', '/user/balance');

// Files API
mirror('POST', '/files', 'files', rawMultipart);
mirror('GET', '/files');
mirror('GET', '/files/:fileId', (req) => `files/${req.params.fileId}`);
mirror('DELETE', '/files/:fileId', (req) => `files/${req.params.fileId}`);

// 工具：网页搜索 / 网页抓取 / OCR / 语音合成 / 语音识别
mirror('POST', '/v1/tools/search');
mirror('POST', '/v1/tools/fetch');
mirror('POST', '/v1/tools/ocr', 'v1/tools/ocr', rawMultipart);
mirror('POST', '/v1/tools/tts');
mirror('POST', '/v1/tools/asr', 'v1/tools/asr', rawMultipart);

module.exports = router;
