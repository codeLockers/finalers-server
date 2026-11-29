'use strict';

const config = require('./config');
const createApp = require('./app');
const logger = require('./utils/logger');
const { getLocalIps } = require('./utils/network');

/**
 * Server bootstrap. Responsible only for creating the app, binding the port
 * and handling process-level lifecycle concerns.
 */
const app = createApp();

const server = app.listen(config.port, () => {
  logger.info(`Proxy server listening on port ${config.port} (${config.env})`);
  logger.info(`  Local:    http://localhost:${config.port}`);

  const localIps = getLocalIps();
  if (localIps.length > 0) {
    for (const { name, address } of localIps) {
      logger.info(`  Network:  http://${address}:${config.port}  (${name})`);
    }
  } else {
    logger.warn('未检测到局域网 IPv4 地址');
  }
});

function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

module.exports = server;