'use strict';

const { Router } = require('express');
const testController = require('../controllers/test.controller');
const asyncHandler = require('../middlewares/async-handler');

/**
 * 专用测试路由（联调用），挂载在 /api/test 下。
 * 仅用于验证 App → proxy 链路是否打通，正式业务接口请勿使用此路由。
 *
 *   GET /api/test/ping
 */
const router = Router();

router.get('/ping', asyncHandler(testController.ping));

module.exports = router;