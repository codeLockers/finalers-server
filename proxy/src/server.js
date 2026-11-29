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

  logger.info(
    `日志级别: ${config.log.level}，写文件: ${
      config.log.toFile ? config.log.dir : '关闭'
    }`,
  );
});

function shutdown(signal, exitCode = 0) {
  logger.info(`收到 ${signal}，正在关闭服务...`);
  server.close(() => process.exit(exitCode));
  // 兜底：5s 内未正常关闭则强制退出
  setTimeout(() => process.exit(exitCode), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// 兜底日志：未捕获的异常 / 未处理的 Promise 拒绝
process.on('unhandledRejection', (reason) => {
  logger.error('未处理的 Promise 拒绝', {
    reason: reason instanceof Error ? reason.stack : String(reason),
  });
});

process.on('uncaughtException', (err) => {
  logger.error('未捕获异常', { stack: err.stack });
  shutdown('uncaughtException', 1);
});

module.exports = server;