'use strict';

const { Router } = require('express');
const proxyController = require('../controllers/proxy.controller');
const asyncHandler = require('../middlewares/async-handler');

/**
 * 通用 API 转发路由。
 *
 * 形态：/{provider}/{上游路径}
 *   例：POST /api/proxy/deepseek/chat/completions
 *       GET  /api/proxy/deepseek/models
 *
 * provider 由 providers 注册表识别，后续扩展 openai 等平台无需改本文件。
 */
const router = Router();

router.all('/:provider/*rest', asyncHandler(proxyController.forward));

module.exports = router;