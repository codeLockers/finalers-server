'use strict';

// 必须在 require app 之前设置：config 在模块加载时读取环境变量
process.env.NODE_ENV = 'production';
process.env.DEEPSEEK_API_KEY = 'sk-test';
delete process.env.ENABLE_RAW_PROXY;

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

test('生产环境不挂载 /api/proxy/*（返回 404）', async (t) => {
  const base = await startServer(t);

  const res = await fetch(`${base}/api/proxy/deepseek/models`);
  assert.strictEqual(res.status, 404);

  const body = await res.json();
  assert.strictEqual(body.code, 404);
});
