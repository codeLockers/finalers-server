'use strict';

const express = require('express');
const cors = require('cors');

const config = require('./config');
const routes = require('./routes');
const gatewayRoute = require('./routes/gateway.route');
const requestId = require('./middlewares/request-id');
const requestLogger = require('./middlewares/request-logger');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');
const { success } = require('./utils/response');

/**
 * Build and configure the Express application.
 *
 * Kept separate from the server bootstrap (src/server.js) so the app can be
 * imported directly in tests without binding a port.
 */
function createApp() {
  const app = express();

  // Global middleware
  app.use(cors());
  app.use(express.json({ limit: config.bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: config.bodyLimit }));
  app.use(requestId);
  app.use(requestLogger);

  // Health check
  app.get('/health', (req, res) => res.json(success({ status: 'ok' })));

  // Feature routes
  app.use('/v1', gatewayRoute); // 统一网关（能力接口，与供应商解耦）
  app.use(routes);

  // 404 + centralized error handling (must be registered last)
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

// 防呆：src/app.js 只构建 Express 应用、不绑定端口。
// 直接 `node src/app.js` 会立刻退出且看不到任何服务日志，这里显式提示正确的入口。
if (require.main === module) {
  console.error(
    'src/app.js 只是 Express 应用工厂，不会监听端口。\n' +
      '请使用 `npm start` 或 `node src/server.js` 启动服务。',
  );
  process.exit(1);
}

module.exports = createApp;