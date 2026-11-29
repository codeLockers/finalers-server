'use strict';

// 固定测试用配置，避免依赖本地 .env（dotenv 不会覆盖已存在的变量）
process.env.DEEPSEEK_API_KEY = 'sk-test';
process.env.DEEPSEEK_BASE_URL = 'https://api.deepseek.com';

const test = require('node:test');
const assert = require('node:assert');

const createApp = require('../src/app');

const UPSTREAM_BASE = 'https://api.deepseek.com';
const originalFetch = global.fetch;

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

/** 用假的 fetch 替换全局 fetch，记录上游请求并返回固定响应。 */
function mockUpstream(t, calls) {
  global.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response('{"upstream":true}', {
      status: 201,
      headers: {
        'content-type': 'application/json',
        'x-upstream': 'yes',
      },
    });
  };

  t.after(() => {
    global.fetch = originalFetch;
  });
}

/** 断言最近一次上游请求的通用字段。 */
function assertUpstream(call, { method, path }) {
  assert.strictEqual(call.init.method, method);
  assert.strictEqual(call.url, `${UPSTREAM_BASE}${path}`);
  assert.strictEqual(call.init.headers.Authorization, 'Bearer sk-test');
}

const JSON_CASES = [
  { method: 'POST', path: '/chat/completions', body: { model: 'deepseek-flash' } },
  { method: 'POST', path: '/responses', body: { model: 'deepseek-flash', input: 'hi' } },
  { method: 'POST', path: '/anthropic/v1/messages', body: { model: 'deepseek-flash' } },
  { method: 'POST', path: '/beta/completions', body: { model: 'deepseek-flash', prompt: 'x' } },
  { method: 'GET', path: '/models' },
  { method: 'GET', path: '/user/balance' },
  { method: 'POST', path: '/v1/tools/search', body: { query: 'DeepSeek' } },
  { method: 'POST', path: '/v1/tools/fetch', body: { url: 'https://example.com' } },
  { method: 'POST', path: '/v1/tools/tts', body: { text: 'hi' } },
  { method: 'GET', path: '/files' },
  { method: 'GET', path: '/files/file-123' },
  { method: 'DELETE', path: '/files/file-123' },
];

const MULTIPART_CASES = [
  { path: '/files' },
  { path: '/v1/tools/ocr' },
  { path: '/v1/tools/asr' },
];

test('JSON 接口 1:1 转发到官方路径并原样回传响应', async (t) => {
  const calls = [];
  mockUpstream(t, calls);
  const base = await startServer(t);

  for (const { method, path, body } of JSON_CASES) {
    calls.length = 0;

    const res = await originalFetch(`${base}/deepseek${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json; charset=utf-8' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });

    // 上游响应原样透传
    assert.strictEqual(res.status, 201, `${method} ${path} 应透传状态码`);
    assert.strictEqual(res.headers.get('x-upstream'), 'yes');
    assert.deepStrictEqual(await res.json(), { upstream: true });

    // 上游请求：方法 + 完整地址 + 注入的鉴权头
    assert.strictEqual(calls.length, 1, `${method} ${path} 应只请求一次上游`);
    assertUpstream(calls[0], { method, path });

    if (body) {
      assert.strictEqual(
        calls[0].init.headers['Content-Type'],
        'application/json; charset=utf-8',
      );
      assert.deepStrictEqual(JSON.parse(calls[0].init.body), body);
    }
  }
});

test('multipart 接口保留原始字节与 boundary 透传', async (t) => {
  const calls = [];
  mockUpstream(t, calls);
  const base = await startServer(t);

  const boundary = '----deepseek-proxy-test';
  const body = `--${boundary}\r\nContent-Disposition: form-data; name="purpose"\r\n\r\nuser_data\r\n--${boundary}--\r\n`;

  for (const { path } of MULTIPART_CASES) {
    calls.length = 0;

    const res = await originalFetch(`${base}/deepseek${path}`, {
      method: 'POST',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      body,
    });

    assert.strictEqual(res.status, 201);

    assert.strictEqual(calls.length, 1);
    assertUpstream(calls[0], { method: 'POST', path });

    // boundary 与原始字节都不能被改写
    assert.strictEqual(
      calls[0].init.headers['Content-Type'],
      `multipart/form-data; boundary=${boundary}`,
    );
    assert.strictEqual(Buffer.from(calls[0].init.body).toString(), body);
  }
});
