'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { stat, readFile } = require('node:fs/promises');

const createApp = require('../src/app');

const FILE_NAME = 'finalers_mobile.ftz';
const FILE_PATH = path.join(__dirname, '..', 'resources', 'models', FILE_NAME);

/** 启动监听随机端口的应用，返回本地访问地址。 */
function startServer(t) {
  const app = createApp();

  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      t.after(() => server.close());
      resolve(`http://127.0.0.1:${server.address().port}`);
    });
  });
}

test('GET /api/files/:name 返回完整文件并声明支持断点续传', async (t) => {
  const { size } = await stat(FILE_PATH);
  const base = await startServer(t);

  const res = await fetch(`${base}/api/files/${FILE_NAME}`);
  const buf = Buffer.from(await res.arrayBuffer());

  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('accept-ranges'), 'bytes');
  assert.match(res.headers.get('content-disposition') || '', /attachment/);
  assert.strictEqual(Number(res.headers.get('content-length')), size);
  assert.strictEqual(buf.length, size);
  // 整段下载应为完整文件内容（与磁盘一致）
  assert.ok(buf.equals(await readFile(FILE_PATH)));
});

test('GET /api/files/:name 带 Range 返回 206 与正确分段', async (t) => {
  const { size } = await stat(FILE_PATH);
  const base = await startServer(t);

  const res = await fetch(`${base}/api/files/${FILE_NAME}`, {
    headers: { Range: 'bytes=0-99' },
  });
  const buf = Buffer.from(await res.arrayBuffer());

  assert.strictEqual(res.status, 206);
  assert.strictEqual(res.headers.get('content-range'), `bytes 0-99/${size}`);
  assert.strictEqual(Number(res.headers.get('content-length')), 100);
  assert.strictEqual(buf.length, 100);
});

test('GET /api/files/:name 带 Range 可从中断处续传至文件末尾', async (t) => {
  const { size } = await stat(FILE_PATH);
  const start = 1024;
  const base = await startServer(t);

  const res = await fetch(`${base}/api/files/${FILE_NAME}`, {
    headers: { Range: `bytes=${start}-` },
  });
  const buf = Buffer.from(await res.arrayBuffer());

  assert.strictEqual(res.status, 206);
  assert.strictEqual(res.headers.get('content-range'), `bytes ${start}-${size - 1}/${size}`);
  assert.strictEqual(buf.length, size - start);
});

test('HEAD /api/files/:name 返回下载所需响应头且无响应体', async (t) => {
  const { size } = await stat(FILE_PATH);
  const base = await startServer(t);

  const res = await fetch(`${base}/api/files/${FILE_NAME}`, { method: 'HEAD' });

  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('accept-ranges'), 'bytes');
  assert.strictEqual(Number(res.headers.get('content-length')), size);
  assert.strictEqual((await res.arrayBuffer()).byteLength, 0);
});

test('越界的 Range 返回 416', async (t) => {
  const { size } = await stat(FILE_PATH);
  const base = await startServer(t);

  const res = await fetch(`${base}/api/files/${FILE_NAME}`, {
    headers: { Range: `bytes=${size + 10}-` },
  });

  assert.strictEqual(res.status, 416);
  assert.strictEqual(res.headers.get('content-range'), `bytes */${size}`);
});

test('文件不存在返回 404，非法文件名（路径穿越）返回 400', async (t) => {
  const base = await startServer(t);

  const missing = await fetch(`${base}/api/files/nope.ftz`);
  const missingBody = await missing.json();
  assert.strictEqual(missing.status, 404);
  assert.strictEqual(missingBody.code, 404);

  // %2F 解码后为 "../package.json"，应被文件名白名单拒绝
  const traversal = await fetch(`${base}/api/files/..%2Fpackage.json`);
  const traversalBody = await traversal.json();
  assert.strictEqual(traversal.status, 400);
  assert.strictEqual(traversalBody.code, 400);
});
