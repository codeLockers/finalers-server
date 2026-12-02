'use strict';

const { Router } = require('express');
const { ROUTE_PREFIX } = require('../constants');
const config = require('../config');

const modelsRoute = require('./models.route');
const fileRoute = require('./file.route');
const proxyRoute = require('./proxy.route');
const testRoute = require('./test.route');

/**
 * Aggregate router: mounts every feature router under the shared prefix.
 *
 * `/api/proxy/*` 是原始透传通道，仅开发环境启用（见 config.rawProxy）。
 */
const router = Router();

router.use(`${ROUTE_PREFIX}/models`, modelsRoute);
router.use(`${ROUTE_PREFIX}/files`, fileRoute);
if (config.rawProxy.enabled) {
  router.use(`${ROUTE_PREFIX}/proxy`, proxyRoute);
}
router.use(`${ROUTE_PREFIX}/test`, testRoute);

module.exports = router;