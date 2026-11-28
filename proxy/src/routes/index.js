'use strict';

const { Router } = require('express');
const { ROUTE_PREFIX } = require('../constants');

const modelsRoute = require('./models.route');
const proxyRoute = require('./proxy.route');

/**
 * Aggregate router: mounts every feature router under the shared prefix.
 */
const router = Router();

router.use(`${ROUTE_PREFIX}/models`, modelsRoute);
router.use(`${ROUTE_PREFIX}/proxy`, proxyRoute);

module.exports = router;