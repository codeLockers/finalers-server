'use strict';

const express = require('express');
const cors = require('cors');

const config = require('./config');
const routes = require('./routes');
const chatRoute = require('./routes/chat.route');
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
  app.use(chatRoute); // POST /chat/completions（1:1 镜像 DeepSeek）
  app.use(routes);

  // 404 + centralized error handling (must be registered last)
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;