'use strict';

const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');

/**
 * 轻量结构化日志器。
 *
 * - 分级：debug < info < warn < error，级别由 config.log.level 控制
 * - 输出：控制台（人类可读）+ 文件（JSON Lines，按天滚动 logs/app-YYYY-MM-DD.log）
 * - 支持 child(bindings) 绑定上下文（如 requestId），便于串联同一请求的日志
 *
 * 用法：
 *   logger.info('消息', { foo: 'bar' });
 *   logger.child({ requestId }).error('出错', { stack });
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel = LEVELS[config.log.level] ?? LEVELS.info;

let fileStream = null;
let fileStreamDate = null;

function today() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function safeStringify(obj) {
  try {
    return JSON.stringify(obj);
  } catch {
    return '"[unserializable]"';
  }
}

/** 惰性打开当天的日志文件流；跨天时自动切换到新文件。 */
function getFileStream() {
  if (!config.log.toFile) return null;

  const date = today();
  if (fileStream && fileStreamDate === date) return fileStream;

  if (fileStream) {
    fileStream.end();
    fileStream = null;
  }

  try {
    fs.mkdirSync(config.log.dir, { recursive: true });
    const file = path.join(config.log.dir, `app-${date}.log`);
    fileStream = fs.createWriteStream(file, { flags: 'a' });
    fileStream.on('error', (err) => {
      process.stderr.write(`[logger] 写日志文件失败: ${err.message}\n`);
    });
    fileStreamDate = date;
  } catch (err) {
    process.stderr.write(`[logger] 创建日志文件失败: ${err.message}\n`);
    return null;
  }

  return fileStream;
}

function formatConsole(record) {
  const { time, level, msg, ...ctx } = record;
  const tail = Object.keys(ctx).length ? ` ${safeStringify(ctx)}` : '';
  return `${time} ${level.toUpperCase().padEnd(5)} ${msg}${tail}`;
}

function write(level, msg, context) {
  if ((LEVELS[level] ?? 0) < minLevel) return;

  const extra = context && typeof context === 'object' ? context : {};
  const record = { time: new Date().toISOString(), level, msg, ...extra };

  // 控制台：warn/error 走 stderr，其余走 stdout
  const line = formatConsole(record) + '\n';
  if (level === 'warn' || level === 'error') {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }

  // 文件：JSON Lines，方便后续用工具检索（grep / jq）
  const stream = getFileStream();
  if (stream) {
    stream.write(safeStringify(record) + '\n');
  }
}

function createLogger(bindings = {}) {
  return {
    child: (extra = {}) => createLogger({ ...bindings, ...extra }),
    debug: (msg, ctx) => write('debug', msg, { ...bindings, ...ctx }),
    info: (msg, ctx) => write('info', msg, { ...bindings, ...ctx }),
    warn: (msg, ctx) => write('warn', msg, { ...bindings, ...ctx }),
    error: (msg, ctx) => write('error', msg, { ...bindings, ...ctx }),
  };
}

module.exports = createLogger();