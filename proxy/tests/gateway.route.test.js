'use strict';

// 固定测试用配置，避免依赖本地 .env（dotenv 不会覆盖已存在的变量）
process.env.DEEPSEEK_API_KEY = 'sk-test';
process.env.DEEPSEEK_BASE_URL = 'https://api.deepseek.com';
process.env.DEFAULT_PROVIDER = 'deepseek';
process.env.MODEL_ALIASES = JSON.stringify({
  'my-chat': { provider: 'deepseek', model: 'deepseek-flash' },
});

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

/** 用假的 fetch 替换全局 fetch，记录上游请求并返回指定响应。 */
function mockUpstream(
  t,
  calls,
  {
    status = 201,
    headers = { 'content-type': 'application/json', 'x-upstream': 'yes' },
    body = '{"upstream":true}',
  } = {},
) {
  global.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(body, { status, headers });
  };

  t.after(() => {
    global.fetch = originalFetch;
  });
}

function postJson(base, path, body) {
  return originalFetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
}

function assertUpstream(call, { method, url }) {
  assert.strictEqual(call.init.method, method);
  assert.strictEqual(call.url, `${UPSTREAM_BASE}${url}`);
  assert.strictEqual(call.init.headers.Authorization, 'Bearer sk-test');
}

const JSON_CASES = [
  { method: 'POST', path: '/v1/chat/completions', upstream: '/chat/completions', body: { model: 'deepseek-flash' } },
  { method: 'POST', path: '/v1/responses', upstream: '/responses', body: { model: 'deepseek-flash' } },
  { method: 'POST', path: '/v1/messages', upstream: '/anthropic/v1/messages', body: { model: 'deepseek-flash' } },
  { method: 'POST', path: '/v1/beta/completions', upstream: '/beta/completions', body: { model: 'deepseek-flash', prompt: 'x' } },
  { method: 'POST', path: '/v1/embeddings', upstream: '/embeddings', body: { model: 'deepseek-flash', input: 'x' } },
  { method: 'GET', path: '/v1/models', upstream: '/models' },
  { method: 'GET', path: '/v1/user/balance', upstream: '/user/balance' },
  { method: 'GET', path: '/v1/files', upstream: '/files' },
  { method: 'GET', path: '/v1/files/file-123', upstream: '/files/file-123' },
  { method: 'DELETE', path: '/v1/files/file-123', upstream: '/files/file-123' },
  { method: 'POST', path: '/v1/tools/search', upstream: '/v1/tools/search', body: { query: 'x' } },
  { method: 'POST', path: '/v1/tools/fetch', upstream: '/v1/tools/fetch', body: { url: 'https://example.com' } },
  { method: 'POST', path: '/v1/audio/speech', upstream: '/v1/tools/tts', body: { text: 'hi' } },
];

const MULTIPART_CASES = [
  { path: '/v1/files', upstream: '/files' },
  { path: '/v1/ocr', upstream: '/v1/tools/ocr' },
  { path: '/v1/audio/transcriptions', upstream: '/v1/tools/asr' },
];

test('统一网关：能力路径 1:1 映射到上游，并统一补充 provider', async (t) => {
  const calls = [];
  mockUpstream(t, calls);
  const base = await startServer(t);

  for (const { method, path, upstream, body } of JSON_CASES) {
    calls.length = 0;

    const res =
      method === 'POST'
        ? await postJson(base, path, body)
        : await originalFetch(`${base}${path}`, { method });

    assert.strictEqual(res.status, 201, `${method} ${path} 应透传状态码`);
    assert.strictEqual(res.headers.get('x-upstream'), 'yes');
    assert.strictEqual(res.headers.get('x-provider'), 'deepseek');
    if (body?.model) {
      assert.strictEqual(res.headers.get('x-model'), body.model);
    }

    // 响应体归一化：保留上游字段，并补充 provider
    assert.deepStrictEqual(await res.json(), { upstream: true, provider: 'deepseek' });

    assert.strictEqual(calls.length, 1, `${method} ${path} 应只请求一次上游`);
    assertUpstream(calls[0], { method, url: upstream });

    if (body) {
      assert.strictEqual(
        calls[0].init.headers['Content-Type'],
        'application/json; charset=utf-8',
      );
      assert.deepStrictEqual(JSON.parse(calls[0].init.body), body);
    }
  }
});

test('provider 选择与网关控制字段清理', async (t) => {
  const calls = [];
  mockUpstream(t, calls);
  const base = await startServer(t);

  // 默认 provider
  await postJson(base, '/v1/chat/completions', { model: 'deepseek-flash' });
  assert.strictEqual(calls[0].url, `${UPSTREAM_BASE}/chat/completions`);
  assert.deepStrictEqual(JSON.parse(calls[0].init.body), { model: 'deepseek-flash' });

  // body.provider 是控制字段，转发前移除
  calls.length = 0;
  await postJson(base, '/v1/chat/completions', {
    provider: 'deepseek',
    model: 'deepseek-flash',
  });
  assert.deepStrictEqual(JSON.parse(calls[0].init.body), { model: 'deepseek-flash' });

  // query.provider 是控制字段，转发前移除；其余 query 保留
  calls.length = 0;
  await originalFetch(`${base}/v1/models?provider=deepseek&foo=bar`);
  assert.strictEqual(calls[0].url, `${UPSTREAM_BASE}/models?foo=bar`);

  // 模型前缀 provider/model
  calls.length = 0;
  await postJson(base, '/v1/chat/completions', { model: 'deepseek/deepseek-flash' });
  assert.deepStrictEqual(JSON.parse(calls[0].init.body), { model: 'deepseek-flash' });

  // 模型别名
  calls.length = 0;
  await postJson(base, '/v1/chat/completions', { model: 'my-chat' });
  assert.deepStrictEqual(JSON.parse(calls[0].init.body), { model: 'deepseek-flash' });

  // 未知 provider -> 统一错误结构，且不请求上游
  calls.length = 0;
  const res = await postJson(base, '/v1/chat/completions?provider=nope', {
    model: 'x',
  });
  assert.strictEqual(res.status, 404);
  assert.deepStrictEqual(await res.json(), {
    error: {
      type: 'unknown_provider',
      message: '未知的提供方: nope',
      code: 404,
      provider: 'nope',
    },
  });
  assert.strictEqual(calls.length, 0);
});

test('multipart 能力保留原始字节与 boundary 透传', async (t) => {
  const calls = [];
  mockUpstream(t, calls);
  const base = await startServer(t);

  const boundary = '----deepseek-proxy-test';
  const body = `--${boundary}\r\nContent-Disposition: form-data; name="purpose"\r\n\r\nuser_data\r\n--${boundary}--\r\n`;

  for (const { path, upstream } of MULTIPART_CASES) {
    calls.length = 0;

    const res = await originalFetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      body,
    });

    assert.strictEqual(res.status, 201);

    assert.strictEqual(calls.length, 1);
    assertUpstream(calls[0], { method: 'POST', url: upstream });

    // boundary 与原始字节都不能被改写
    assert.strictEqual(
      calls[0].init.headers['Content-Type'],
      `multipart/form-data; boundary=${boundary}`,
    );
    assert.strictEqual(Buffer.from(calls[0].init.body).toString(), body);
  }
});

test('SSE 响应逐行归一化：补充 provider，保留 event 与 [DONE]', async (t) => {
  const calls = [];
  const sse =
    'event: message_start\n' +
    'data: {"type":"message_start","message":{"id":"1"}}\n' +
    '\n' +
    'data: {"type":"content_block_delta","delta":{"text":"hi"}}\n' +
    '\n' +
    'data: [DONE]\n' +
    '\n';

  mockUpstream(t, calls, {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
    body: sse,
  });
  const base = await startServer(t);

  const res = await postJson(base, '/v1/messages', { model: 'deepseek-flash' });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('x-provider'), 'deepseek');

  const text = await res.text();
  assert.match(text, /event: message_start\n/);
  assert.match(
    text,
    /data: \{"type":"message_start","message":\{"id":"1"\},"provider":"deepseek"\}\n/,
  );
  assert.match(
    text,
    /data: \{"type":"content_block_delta","delta":\{"text":"hi"\},"provider":"deepseek"\}\n/,
  );
  assert.match(text, /data: \[DONE\]\n/);
});

test('二进制响应（TTS）原样透传并附加 X-Provider 头', async (t) => {
  const calls = [];
  const audio = Buffer.from('audio-bytes');

  mockUpstream(t, calls, {
    status: 200,
    headers: { 'content-type': 'audio/wav' },
    body: audio,
  });
  const base = await startServer(t);

  const res = await postJson(base, '/v1/audio/speech', { text: 'hi' });

  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('content-type'), 'audio/wav');
  assert.strictEqual(res.headers.get('x-provider'), 'deepseek');
  assert.deepStrictEqual(Buffer.from(await res.arrayBuffer()), audio);
});

test('上游 4xx/5xx 归一化为统一错误结构', async (t) => {
  const calls = [];

  mockUpstream(t, calls, {
    status: 401,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      error: { type: 'authentication_error', message: 'bad key', code: 'invalid_api_key' },
    }),
  });
  const base = await startServer(t);

  const res = await postJson(base, '/v1/chat/completions', { model: 'deepseek-flash' });

  assert.strictEqual(res.status, 401);
  assert.strictEqual(res.headers.get('x-provider'), 'deepseek');
  assert.deepStrictEqual(await res.json(), {
    error: {
      type: 'authentication_error',
      message: 'bad key',
      code: 'invalid_api_key',
      provider: 'deepseek',
    },
  });
});

test('通用转发路由 /api/proxy/:provider/*rest 仍原样透传', async (t) => {
  const calls = [];
  mockUpstream(t, calls);
  const base = await startServer(t);

  const res = await originalFetch(`${base}/api/proxy/deepseek/models?foo=bar`);

  assert.strictEqual(res.status, 201);
  assert.strictEqual(calls[0].url, `${UPSTREAM_BASE}/models?foo=bar`);
  assert.strictEqual(calls[0].init.method, 'GET');
  // 通用转发不做归一化
  assert.deepStrictEqual(await res.json(), { upstream: true });
});
