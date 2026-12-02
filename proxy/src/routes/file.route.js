'use strict';

const { Router } = require('express');
const fileController = require('../controllers/file.controller');
const asyncHandler = require('../middlewares/async-handler');

/**
 * 文件下载接口。
 *
 * - `GET /api/files/:name`  下载 resources/models 下的文件（支持 Range 断点续传）
 * - `HEAD /api/files/:name` 仅返回下载所需的响应头（Express 的 GET 路由自动支持 HEAD）
 */
const router = Router();

router.get('/:name', asyncHandler(fileController.download));

module.exports = router;
