'use strict';

const path = require('node:path');
const { stat } = require('node:fs/promises');
const AppError = require('../utils/app-error');

// 可下载文件目录：resources/models（与 resources/jsons 同级的静态资源目录）
const FILE_DIR = path.join(__dirname, '..', '..', 'resources', 'models');

// 仅允许纯文件名（不含路径分隔符），杜绝路径穿越
const SAFE_NAME = /^[A-Za-z0-9._-]+$/;

/**
 * 解析 resources/models 下的可下载文件。
 *
 * 返回 `{ name, path, size }`，供控制器交给 `res.sendFile`（其内部处理 Range）。
 * 非法文件名抛 400，文件不存在/非普通文件抛 404。
 */
async function resolveFile(name) {
  if (
    typeof name !== 'string' ||
    !SAFE_NAME.test(name) ||
    name === '.' ||
    name === '..'
  ) {
    throw new AppError('Invalid file name', 400);
  }

  const filePath = path.join(FILE_DIR, name);

  // 纵深防御：确保拼接后的路径仍在 FILE_DIR 内（如平台对分隔符的处理有差异）
  const relative = path.relative(FILE_DIR, filePath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new AppError('Invalid file name', 400);
  }

  let stats;
  try {
    stats = await stat(filePath);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') {
      throw new AppError(`File not found: ${name}`, 404);
    }
    throw new AppError('Failed to read file', 500, { cause: err });
  }

  if (!stats.isFile()) {
    throw new AppError(`File not found: ${name}`, 404);
  }

  return { name, path: filePath, size: stats.size };
}

module.exports = { resolveFile, FILE_DIR };
