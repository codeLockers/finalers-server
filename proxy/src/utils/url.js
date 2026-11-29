'use strict';

/**
 * 拼接 base URL 与相对路径，自动处理两侧多余/缺失的斜杠。
 *
 * joinUrl('https://api.deepseek.com/', 'chat/completions')
 *   => 'https://api.deepseek.com/chat/completions'
 *
 * @param {string} base
 * @param {string} [path]
 * @returns {string}
 */
function joinUrl(base, path = '') {
  if (!base) return path;
  if (!path) return base;
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

module.exports = { joinUrl };