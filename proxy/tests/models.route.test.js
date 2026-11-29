'use strict';

const test = require('node:test');
const assert = require('node:assert');

const createApp = require('../src/app');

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

test('GET /api/models 返回 ai_models.json 的模型列表', async (t) => {
  const base = await startServer(t);
  const res = await fetch(`${base}/api/models`);

  assert.strictEqual(res.status, 200);
  const body = await res.json();

  assert.strictEqual(body.code, 200);
  assert.strictEqual(body.message, '');
  assert.ok(Array.isArray(body.data));
  assert.ok(body.data.length > 0);
  assert.ok(body.data.every((model) => typeof model.id === 'string'));
  assert.ok(body.data.every((model) => typeof model.downloadUrl === 'string'));
});

test('GET /api/models/mirrors 返回 ai_model_mirrors.json 的镜像列表', async (t) => {
  const base = await startServer(t);
  const res = await fetch(`${base}/api/models/mirrors`);

  assert.strictEqual(res.status, 200);
  const body = await res.json();

  assert.strictEqual(body.code, 200);
  assert.ok(Array.isArray(body.data));
  assert.ok(body.data.length > 0);
  assert.ok(body.data.every((mirror) => typeof mirror.id === 'string'));
  assert.ok(body.data.every((mirror) => typeof mirror.mirrorUrl === 'string'));
});

test('GET /api/models/required-resources 返回 ai_required_resources.json 的必选资源', async (t) => {
  const base = await startServer(t);
  const res = await fetch(`${base}/api/models/required-resources`);

  assert.strictEqual(res.status, 200);
  const body = await res.json();

  assert.strictEqual(body.code, 200);
  assert.ok(body.data && Array.isArray(body.data.models));
  assert.ok(body.data.models.length > 0);
  assert.ok(body.data.models.every((model) => model.isRequired === true));
});

test('未知的模型子路径返回 404', async (t) => {
  const base = await startServer(t);
  const res = await fetch(`${base}/api/models/nope`);

  assert.strictEqual(res.status, 404);
  const body = await res.json();
  assert.strictEqual(body.code, 404);
  assert.strictEqual(body.data, null);
});
