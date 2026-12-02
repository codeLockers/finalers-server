'use strict';

const fileService = require('../services/file.service');

/**
 * GET /api/files/:name —— 下载 resources/models 下的文件。
 *
 * 通过 `res.sendFile`（基于 `send`）实现完整下载能力：
 * - `Accept-Ranges: bytes` + `Range` 请求 → `206 Partial Content`（断点续传）
 * - `If-Range` / `If-None-Match` / `If-Modified-Since` → 条件请求
 * - `ETag` / `Last-Modified` → 客户端校验文件是否变化
 * - HEAD 请求自动响应头信息，无响应体
 * - 非法 `Range` → `416 Range Not Satisfiable`
 */
async function download(req, res, next) {
  const file = await fileService.resolveFile(req.params.name);

  res.set({
    'Accept-Ranges': 'bytes',
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${file.name}"`,
  });

  res.sendFile(
    file.path,
    { acceptRanges: true, cacheControl: false, etag: true, lastModified: true },
    (err) => {
      if (!err) return;

      // 响应已开始（如客户端中途断开）：无法再写错误响应，只能终止连接。
      if (res.headersSent) {
        res.destroy(err);
        return;
      }

      next(err);
    },
  );
}

module.exports = { download };
