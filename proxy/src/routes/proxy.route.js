'use strict';

const { Router } = require('express');
const proxyController = require('../controllers/proxy.controller');
const asyncHandler = require('../middlewares/async-handler');

/**
 * Routes that forward requests to the upstream AI provider (DeepSeek).
 * TODO: define concrete endpoints, e.g.
 *   router.post('/chat', asyncHandler(proxyController.chat));
 */
const router = Router();

module.exports = router;