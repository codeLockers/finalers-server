'use strict';

const { Router } = require('express');
const modelsController = require('../controllers/models.controller');
const asyncHandler = require('../middlewares/async-handler');

/**
 * AI 模型元数据接口，读取 `resources/jsons` 下的静态 JSON 文件。
 *
 *   GET /api/models                      -> ai_models.json
 *   GET /api/models/mirrors              -> ai_model_mirrors.json
 *   GET /api/models/required-resources   -> ai_required_resources.json
 */
const router = Router();

router.get('/', asyncHandler(modelsController.list));
router.get('/mirrors', asyncHandler(modelsController.listMirrors));
router.get('/required-resources', asyncHandler(modelsController.listRequiredResources));

module.exports = router;
