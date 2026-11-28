'use strict';

const config = require('./config');
const createApp = require('./app');
const logger = require('./utils/logger');

/**
 * Server bootstrap. Responsible only for creating the app, binding the port
 * and handling process-level lifecycle concerns.
 */
const app = createApp();

const server = app.listen(config.port, () => {
  logger.info(`Proxy server listening on port ${config.port} (${config.env})`);
});

function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = server;