'use strict';

const { readFile } = require('node:fs/promises');
const path = require('node:path');
const AppError = require('../utils/app-error');

/**
 * 读取并缓存 `proxy/resources/jsons` 下的静态 JSON 资源。
 *
 * 这些文件在运行期只读，首次读取后缓存在进程内，避免每次请求都落盘。
 * 返回的是各文件顶层的 `data` 字段（控制器再套统一响应结构）。
 */

const JSON_DIR = path.join(__dirname, '..', '..', 'resources', 'jsons');

/** 文件名 -> 解析后的 JSON 对象 */
const cache = new Map();

/**
 * 读取并缓存指定 JSON 文件。
 * @param {string} filename 如 `ai_models.json`
 * @returns {Promise<any>} 解析后的完整 JSON
 */
async function loadJson(filename) {
  if (cache.has(filename)) {
    return cache.get(filename);
  }

  try {
    const raw = await readFile(path.join(JSON_DIR, filename), 'utf8');
    const json = JSON.parse(raw);

    if (json === null || typeof json !== 'object' || !('data' in json)) {
      throw new Error('缺少顶层 data 字段');
    }

    cache.set(filename, json);
    return json;
  } catch (err) {
    throw new AppError(`加载资源文件失败: ${filename}`, 500, { cause: err });
  }
}

/** 获取模型列表（`ai_models.json` 的 data 数组）。 */
async function listModels() {
  const { data } = await loadJson('ai_models.json');
  return data;
}

/** 获取模型镜像列表（`ai_model_mirrors.json` 的 data 数组）。 */
async function listMirrors() {
  const { data } = await loadJson('ai_model_mirrors.json');
  return data;
}

/** 获取必选资源（`ai_required_resources.json` 的 data 对象）。 */
async function listRequiredResources() {
  const { data } = await loadJson('ai_required_resources.json');
  return data;
}

module.exports = { listModels, listMirrors, listRequiredResources };
