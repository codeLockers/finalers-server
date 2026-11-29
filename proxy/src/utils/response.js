'use strict';

/**
 * 统一响应结构：{ code, message, data }
 *
 * - 成功：code 固定为 200，message 为空串，data 为业务数据
 * - 失败：code 为对应 HTTP 状态码，message 为错误信息，data 为 null
 *
 * 约定：code 与 HTTP 状态码保持一致，避免业务码与 HTTP 码两套体系并存。
 */

function success(data = null, message = '') {
  return { code: 200, message, data };
}

function fail(code = 500, message = 'Internal Server Error', data = null) {
  return { code, message, data };
}

module.exports = { success, fail };