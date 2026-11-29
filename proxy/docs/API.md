# Proxy 接口文档

> 基础地址：`http://localhost:3000`（也可用本机局域网 IP，如 `http://192.168.31.93:3000`）
> 端口由 `.env` 的 `PORT` 控制，默认 `3000`。

---

## 1. 通用约定

### 1.1 统一响应结构（业务接口）

除「转发接口」外，所有业务接口统一返回：

```jsonc
{
  "code": 200,      // 与 HTTP 状态码一致
  "message": "",    // 成功为空字符串，失败为错误信息
  "data": {}        // 业务数据；失败时为 null
}
```

- **成功**：HTTP 200，`code` 为 200，`message` 为空，`data` 为数据。
- **失败**：HTTP 状态码 = `code`，`message` 为错误信息，`data` 为 `null`。

错误示例：

```json
{ "code": 404, "message": "Not found: GET /api/nope", "data": null }
```

### 1.2 转发接口的响应（透传）

`/api/proxy/*` 下的转发接口 **不套用** 上面的统一结构，而是把上游响应
**状态码、响应头、响应体原样返回**（见接口 4）。

---

## 2. 接口清单

| 方法 | 路径 | 作用 | 响应风格 |
|------|------|------|----------|
| GET | `/health` | 健康检查 | 统一结构 |
| GET | `/api/test/ping` | 联调/连通性测试，回显请求 + 假数据 | 统一结构 |
| ALL | `/api/proxy/:provider/*rest` | 透明转发到上游平台 API（如 DeepSeek） | 原样透传 |
| POST | `/chat/completions` | DeepSeek 对话补全（1:1 镜像官方） | 原样透传（JSON / SSE） |
| GET | `/api/models` | 模型元数据（**预留，未实现**） | — |

---

## 3. 业务接口

### 3.1 健康检查

- **方法与路径**：`GET /health`
- **作用**：确认服务存活（可用于探活 / 负载均衡健康检查）。
- **请求参数**：无。
- **响应**：

```json
{ "code": 200, "message": "", "data": { "status": "ok" } }
```

- **示例**：

```bash
curl http://localhost:3000/health
```

---

### 3.2 联调测试接口

- **方法与路径**：`GET /api/test/ping`
- **作用**：验证 App → proxy → route → controller → service 链路是否打通。
  会回显请求信息，并返回一段假数据。
- **请求参数**：

| 位置 | 名称 | 类型 | 必填 | 说明 |
|------|------|------|------|------|
| Query | 任意 | string | 否 | 任意查询参数，原样回显到 `data.echo.query` |

- **响应字段**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `data.message` | string | 固定为 `pong` |
| `data.serverTime` | string | 服务器当前时间（ISO 8601） |
| `data.env` | string | 运行环境（`development` 等） |
| `data.echo` | object | 回显：`{ method, path, query }` |
| `data.sample` | array | 假数据示例 |

- **响应示例**（`GET /api/test/ping?foo=bar`）：

```json
{
  "code": 200,
  "message": "",
  "data": {
    "message": "pong",
    "serverTime": "2026-11-29T07:00:00.000Z",
    "env": "development",
    "echo": {
      "method": "GET",
      "path": "/api/test/ping?foo=bar",
      "query": { "foo": "bar" }
    },
    "sample": [
      { "id": "mock-1", "name": "测试数据 A" },
      { "id": "mock-2", "name": "测试数据 B" }
    ]
  }
}
```

- **示例**：

```bash
curl "http://localhost:3000/api/test/ping?foo=bar"
```

---

### 3.3 模型元数据（预留，未实现）

- **方法与路径**：`GET /api/models`
- **作用**：规划用于返回 AI 模型元数据（读取仓库 `ai/*.json`）。
- **状态**：**当前未实现**，访问会返回 404。
- **响应（当前）**：

```json
{ "code": 404, "message": "Not found: GET /api/models", "data": null }
```

---

## 4. 透明转发接口

### 4.1 通用转发

- **方法与路径**：`ALL /api/proxy/:provider/*rest`
- **支持方法**：`GET` / `POST` / `PUT` / `PATCH` / `DELETE` / `HEAD` / `OPTIONS`
- **作用**：把请求原样转发到指定平台的**上游 API**，并把上游响应原样返回
  （状态码 + 响应头 + 响应体），**不做任何包装或改写**。

#### 路径参数

| 名称 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `provider` | string | 是 | 平台标识，目前支持 `deepseek` |
| `rest` | string | 是 | 上游相对路径，拼接到该平台 `baseUrl` 之后 |

> 上游地址 = 平台 `baseUrl` + `rest`
> 例：`provider=deepseek`、`rest=models` → `https://api.deepseek.com/models`

#### 其他请求参数

| 位置 | 名称 | 类型 | 必填 | 说明 |
|------|------|------|------|------|
| Query | 任意 | string | 否 | 原样拼接到上游 URL 的查询串 |
| Body | 任意 JSON | object | 否 | POST/PUT 等方法的请求体，原样作为上游请求体 |

> **鉴权**：服务端会按平台配置自动注入 `Authorization: Bearer <API_KEY>`
> （DeepSeek 的 key 来自 `.env` 的 `DEEPSEEK_API_KEY`），客户端无需也不能自行传上游 key。

#### 响应

**原样透传**上游响应：

- 状态码：与上游一致（如 `200`、`401`、`429` …）。
- 响应头：与上游一致（过滤 hop-by-hop 头以及 `content-encoding`/`content-length`）。
- 响应体：与上游响应体逐字节一致。
- **不套用** `{ code, message, data }`。

#### 示例 1：获取模型列表

```bash
curl http://localhost:3000/api/proxy/deepseek/models
```

响应（与 `https://api.deepseek.com/models` 完全一致）：

```json
{
  "object": "list",
  "data": [
    { "id": "deepseek-flash", "object": "model", "owned_by": "deepseek", "name": "DeepSeek-V4.1-Flash", "...": "..." },
    { "id": "deepseek-v4-pro", "object": "model", "owned_by": "deepseek", "name": "DeepSeek-V4-Pro", "...": "..." }
  ]
}
```

#### 示例 2：转发对话请求

```bash
curl -X POST http://localhost:3000/api/proxy/deepseek/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"你好"}]}'
```

响应即 DeepSeek `chat/completions` 的原始返回。

#### 错误响应（此类错误仍使用统一结构）

| 场景 | HTTP | 响应 |
|------|------|------|
| 未知平台标识 | 404 | `{ "code": 404, "message": "未知的提供方: xxx", "data": null }` |
| 上游网络失败 / 超时 | 502 | `{ "code": 502, "message": "[deepseek] 上游请求失败: ...", "data": null }` |

> 说明：当上游**正常返回**（包括 4xx/5xx）时，属于「原样透传」，不会套用统一结构；
> 只有「未知平台」「连不上上游」这类代理自身错误才返回统一结构。

---

## 5. 对话补全（Chat Completions）

与 DeepSeek 官方 `POST /chat/completions` **1:1 对应**：请求体、响应（普通 JSON / SSE 流式）
完全一致，可直接参考官方文档中的 `CreateChatCompletionRequest` / `CreateChatCompletionResponse`。

- **方法与路径**：`POST /chat/completions`（本服务根路径，镜像官方路径）
- **转发目标**：`https://api.deepseek.com/chat/completions`
- **鉴权**：服务端自动注入 `Authorization: Bearer <DEEPSEEK_API_KEY>`，客户端无需传 key。
- **请求体**：与官方完全一致（`model`、`messages` 必填；`stream`、`temperature`、`tools`、
  `response_format`、`thinking`、`reasoning_effort` 等可选参数一律原样透传）。
- **响应**：
  - `stream` 为 `false` / 省略 → `application/json`，返回 `chat.completion` 对象（原样）。
  - `stream` 为 `true` → `text/event-stream`，逐块透传，以 `data: [DONE]` 结尾（原样）。
  - **不套用** `{ code, message, data }`。

> 等价写法：`POST /api/proxy/deepseek/chat/completions`（通用转发路由）行为完全相同。
> 用 OpenAI 兼容 SDK 时，把 `base_url` 设为 `http://<host>:3000` 即可。

### 示例：非流式

```bash
curl http://localhost:3000/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-flash",
    "messages": [{"role": "user", "content": "Say hello."}],
    "max_tokens": 32,
    "temperature": 0,
    "stream": false
  }'
```

响应（结构见官方 `CreateChatCompletionResponse`）：

```json
{
  "id": "88beaa90-17fd-45fc-939c-2ef75e2d913c",
  "object": "chat.completion",
  "created": 1793084842,
  "model": "deepseek-flash",
  "choices": [
    {
      "index": 0,
      "message": { "role": "assistant", "content": "Hello! 👋 How can I help you today?" },
      "logprobs": null,
      "finish_reason": "stop"
    }
  ],
  "usage": { "prompt_tokens": 7, "completion_tokens": 11, "total_tokens": 18 },
  "system_fingerprint": "e72d3c7f663d3e1383b00b3884cb4501"
}
```

### 示例：流式

```bash
curl -N http://localhost:3000/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-flash",
    "messages": [{"role": "user", "content": "Say hello."}],
    "stream": true
  }'
```

返回 `text/event-stream`，每行一个 chunk，最后一行 `data: [DONE]`：

```
data: {"id":"...","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":null}]}

data: {"id":"...","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"Hello"},"finish_reason":null}]}

...

data: [DONE]
```

> 请求体上限由 `BODY_LIMIT`（默认 `25mb`）控制；上游超时由 `UPSTREAM_TIMEOUT_MS`
> （默认 `300000`，设为 `0` 表示不超时）控制。

---

## 6. 启动

```bash
cd proxy
cp .env.example .env      # 填入 DEEPSEEK_API_KEY
npm install
npm run dev               # 或 npm start
```

启动后终端会打印可访问的地址：

```
Local:    http://localhost:3000
Network:  http://192.168.31.93:3000  (en0)
```