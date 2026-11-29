'use strict';

const { Router } = require('express');
const { ROUTE_PREFIX } = require('../constants');

const modelsRoute = require('./models.route');
const proxyRoute = require('./proxy.route');
const testRoute = require('./test.route');

/**
 * Aggregate router: mounts every feature router under the shared prefix.
 */
const router = Router();

router.use(`${ROUTE_PREFIX}/models`, modelsRoute);
router.use(`${ROUTE_PREFIX}/proxy`, proxyRoute);
router.use(`${ROUTE_PREFIX}/test`, testRoute);

module.exports = router;