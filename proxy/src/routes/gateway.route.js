'use strict';

const express = require('express');
const { Router } = require('express');
const { createCapabilityHandler } = require('../controllers/gateway.controller');
const asyncHandler = require('../middlewares/async-handler');
const config = require('../config');

/**
 * 统一网关（/v1）：对外是「能力接口」，与供应商解耦。
 *
 * 供应商由请求决定（见 routing.service）：provider 参数 / 模型前缀 / 别名 / 默认提供方。
 * 例如：
 *   POST /v1/chat/completions  { "model": "deepseek-flash", ... }
 *   POST /v1/ocr               （multipart）
 *   GET  /v1/models?provider=deepseek
 */
const router = Router();

/** 原样接收 multipart/form-data（Files 上传、OCR、ASR）。 */
const rawMultipart = express.raw({
  type: 'multipart/form-data',
  limit: config.bodyLimit,
});

const handler = (capability, options) =>
  asyncHandler(createCapabilityHandler(capability, options));

// 对话 / 补全 / 向量
router.post('/chat/completions', handler('chat'));
router.post('/responses', handler('responses'));
router.post('/messages', handler('messages'));
router.post('/beta/completions', handler('fim'));
router.post('/embeddings', handler('embeddings'));

// 模型 / 余额
router.get('/models', handler('models'));
router.get('/user/balance', handler('balance'));

// Files API
router.post('/files', rawMultipart, handler('files'));
router.get('/files', handler('files'));
router.get('/files/:fileId', handler('files', { subPath: (req) => req.params.fileId }));
router.delete('/files/:fileId', handler('files', { subPath: (req) => req.params.fileId }));

// 工具 / 多模态
router.post('/tools/search', handler('search'));
router.post('/tools/fetch', handler('fetch'));
router.post('/ocr', rawMultipart, handler('ocr'));
router.post('/audio/transcriptions', rawMultipart, handler('asr'));
router.post('/audio/speech', handler('tts'));

module.exports = router;
