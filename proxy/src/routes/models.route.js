'use strict';

const { Router } = require('express');
const modelsController = require('../controllers/models.controller');
const asyncHandler = require('../middlewares/async-handler');

/**
 * Routes exposing AI model metadata (from the repository-level `ai/` folder).
 * TODO: define concrete endpoints, e.g.
 *   router.get('/', asyncHandler(modelsController.list));
 *   router.get('/mirrors', asyncHandler(modelsController.listMirrors));
 */
const router = Router();

module.exports = router;