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

`/api/proxy/*` 下的通用转发接口（**仅开发环境启用**）**不套用** 上面的统一结构，而是把上游响应
**状态码、响应头、响应体原样返回**。`/v1/*` 统一网关接口使用另一套稳定契约：
JSON / SSE 响应补充 `provider` 字段，错误统一为 `{ error: { ... } }`（见接口 4、5）。

---

## 2. 接口清单

| 方法                | 路径                                 | 作用                                                        | 响应风格               |
| ------------------- | ------------------------------------ | ----------------------------------------------------------- | ---------------------- |
| GET                 | `/health`                          | 健康检查                                                    | 统一结构               |
| GET                 | `/api/test/ping`                   | 联调/连通性测试，回显请求 + 假数据                          | 统一结构               |
| ALL                 | `/api/proxy/:provider/*rest`       | 透明转发到上游平台 API（如 DeepSeek，**仅开发环境**） | 原样透传               |
| GET                 | `/api/models`                      | AI 模型列表（`ai_models.json`）                           | 统一结构               |
| GET                 | `/api/models/mirrors`              | 模型镜像列表（`ai_model_mirrors.json`）                   | 统一结构               |
| GET                 | `/api/models/required-resources`   | 必选资源（`ai_required_resources.json`）                  | 统一结构               |
| GET                 | `/api/files/:name`                 | 下载 `resources/models` 下的文件（支持 Range 断点续传）    | 文件流（二进制）       |
| POST                | `/v1/chat/completions`             | 统一对话补全                                                | 归一化（JSON / SSE + provider） |
| POST                | `/v1/responses`                    | 统一 Responses API                                          | 归一化（JSON / SSE + provider） |
| POST                | `/v1/messages`                     | 统一 Messages API（Anthropic 兼容）                         | 归一化（JSON / SSE + provider） |
| POST                | `/v1/beta/completions`             | 统一 FIM 补全（Beta）                                       | 归一化（JSON / SSE + provider） |
| POST                | `/v1/embeddings`                   | 统一向量嵌入                                                | 归一化（JSON + provider）       |
| GET                 | `/v1/models`                       | 统一模型列表                                                | 归一化（JSON + provider）       |
| GET                 | `/v1/user/balance`                 | 统一账户余额                                                | 归一化（JSON + provider）       |
| POST/GET/GET/DELETE | `/v1/files`、`/v1/files/:fileId` | 统一 Files API                                              | 归一化（JSON + provider）       |
| POST                | `/v1/tools/search`                 | 统一网页搜索                                                | 归一化（JSON + provider）       |
| POST                | `/v1/tools/fetch`                  | 统一网页抓取                                                | 归一化（JSON + provider）       |
| POST                | `/v1/ocr`                          | 统一 OCR（multipart）                                       | 归一化（JSON + provider）       |
| POST                | `/v1/audio/transcriptions`         | 统一语音识别（multipart）                                   | 归一化（JSON + provider）       |
| POST                | `/v1/audio/speech`                 | 统一语音合成                                                | 归一化（二进制 + 响应头） |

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

| 位置  | 名称 | 类型   | 必填 | 说明                                         |
| ----- | ---- | ------ | ---- | -------------------------------------------- |
| Query | 任意 | string | 否   | 任意查询参数，原样回显到 `data.echo.query` |

- **响应字段**：

| 字段                | 类型   | 说明                              |
| ------------------- | ------ | --------------------------------- |
| `data.message`    | string | 固定为 `pong`                   |
| `data.serverTime` | string | 服务器当前时间（ISO 8601）        |
| `data.env`        | string | 运行环境（`development` 等）    |
| `data.echo`       | object | 回显：`{ method, path, query }` |
| `data.sample`     | array  | 假数据示例                        |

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

### 3.3 AI 模型元数据

读取 `proxy/resources/jsons` 下的静态 JSON。各接口返回文件的顶层 `data` 字段，
再套用统一响应结构（`{ code, message, data }`）。

| 方法与路径                             | 数据来源                       | `data` 类型                                                                                                        |
| -------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `GET /api/models`                    | `ai_models.json`             | 模型对象数组                                                                                                         |
| `GET /api/models/mirrors`            | `ai_model_mirrors.json`      | 镜像对象数组（`id`、`descriptionZh`、`mirrorUrl`、`device`）                                                 |
| `GET /api/models/required-resources` | `ai_required_resources.json` | 对象（`models` 数组，含 `isRequired`、`version`、`requiredAppVersion`、`changelogZh`、`changelogEn` 等） |

示例：

```bash
curl http://localhost:3000/api/models
curl http://localhost:3000/api/models/mirrors
curl http://localhost:3000/api/models/required-resources
```

响应示例：

```json
{
  "code": 200,
  "message": "",
  "data": [
    {
      "id": "hunyuan-1.8b-instruct-q4",
      "name": "Hunyuan 1.8B Instruct",
      "sizeBytes": 1133084864,
      "downloadUrl": "https://modelscope.cn/...",
      "format": "GGUF",
      "quantization": "Q4_K_M",
      "parametersB": 1.8,
      "maxContextLength": 262144,
      "capabilities": ["chat", "instruct"],
      "family": "hunyuan",
      "descriptionZh": "腾讯出品的紧凑模型，中文对话能力扎实",
      "device": "low"
    }
  ]
}
```

---

### 3.4 文件下载（支持断点续传）

- **方法与路径**：`GET /api/files/:name`（同时支持 `HEAD`）
- **作用**：下载 `proxy/resources/models` 下的文件（如 `finalers_mobile.ftz`），
  支持标准 HTTP 断点续传。
- **路径参数**：

| 名称     | 类型   | 必填 | 说明                                       |
| -------- | ------ | ---- | ------------------------------------------ |
| `name` | string | 是   | 文件名，仅允许 `A-Za-z0-9._-`，禁止路径穿越 |

#### 断点续传

服务端返回 `Accept-Ranges: bytes` 并支持 `Range` 请求：

| 请求                                | 响应                                                        |
| ----------------------------------- | ----------------------------------------------------------- |
| 首次下载（无 `Range`）            | `200 OK`，`Content-Length` 为文件大小                       |
| 中断后续传 `Range: bytes=1024-`   | `206 Partial Content`，`Content-Range: bytes 1024-<末字节>/<总长>` |
| 区间越界/非法                     | `416 Range Not Satisfiable`，`Content-Range: bytes */<总长>` |

同时支持 `If-Range` / `If-None-Match` / `If-Modified-Since` 条件请求
（响应带 `ETag`、`Last-Modified`）：文件未变化时返回 `304`；续传时若文件已变化，
可通过 `If-Range` 回退为 `200` 全量下载。

示例（完整下载）：

```bash
curl -O -J http://localhost:3000/api/files/finalers_mobile.ftz
```

示例（断点续传，先下 1KB 再从 1KB 处续传）：

```bash
curl -r 0-1023 -o part1 http://localhost:3000/api/files/finalers_mobile.ftz
curl -r 1024- -o part2 http://localhost:3000/api/files/finalers_mobile.ftz
cat part1 part2 > finalers_mobile.ftz
```

> 错误响应沿用统一结构：文件不存在返回 `404`，非法文件名返回 `400`。

---

## 4. 透明转发接口

### 4.1 通用转发

> **仅开发环境启用**：由 `ENABLE_RAW_PROXY` 控制，默认在 `NODE_ENV=development`
> 时开启；生产环境访问会返回 404。需要临时开启时设置 `ENABLE_RAW_PROXY=true`。

- **方法与路径**：`ALL /api/proxy/:provider/*rest`
- **支持方法**：`GET` / `POST` / `PUT` / `PATCH` / `DELETE` / `HEAD` / `OPTIONS`
- **作用**：把请求原样转发到指定平台的**上游 API**，并把上游响应原样返回
  （状态码 + 响应头 + 响应体），**不做任何包装或改写**。

#### 路径参数

| 名称         | 类型   | 必填 | 说明                                        |
| ------------ | ------ | ---- | ------------------------------------------- |
| `provider` | string | 是   | 平台标识，目前支持 `deepseek`             |
| `rest`     | string | 是   | 上游相对路径，拼接到该平台 `baseUrl` 之后 |

> 上游地址 = 平台 `baseUrl` + `rest`
> 例：`provider=deepseek`、`rest=models` → `https://api.deepseek.com/models`

#### 其他请求参数

| 位置  | 名称      | 类型   | 必填 | 说明                                        |
| ----- | --------- | ------ | ---- | ------------------------------------------- |
| Query | 任意      | string | 否   | 原样拼接到上游 URL 的查询串                 |
| Body  | 任意 JSON | object | 否   | POST/PUT 等方法的请求体，原样作为上游请求体 |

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

| 场景                | HTTP | 响应                                                                         |
| ------------------- | ---- | ---------------------------------------------------------------------------- |
| 未知平台标识        | 404  | `{ "code": 404, "message": "未知的提供方: xxx", "data": null }`            |
| 上游网络失败 / 超时 | 502  | `{ "code": 502, "message": "[deepseek] 上游请求失败: ...", "data": null }` |

> 说明：当上游**正常返回**（包括 4xx/5xx）时，属于「原样透传」，不会套用统一结构；
> 只有「未知平台」「连不上上游」这类代理自身错误才返回统一结构。

---

## 5. 统一网关接口（/v1）

对外暴露的是**能力接口**，与具体供应商解耦：服务端根据请求选择 provider，
再转发到该供应商对应的上游路径。后续更换模型供应商（如从 DeepSeek 换成火山）时，
只需新增 provider 适配器，**客户端无需改动**。

### 5.1 渠道选择

优先级：

```
provider 参数 > 模型前缀 provider/model > 模型别名 > 默认提供方（DEFAULT_PROVIDER，默认 deepseek）
```

`provider` 可以放在：

| 位置      | 示例                                                |
| --------- | --------------------------------------------------- |
| Query     | `GET /v1/models?provider=deepseek`                |
| Header    | `X-Provider: deepseek`                            |
| JSON Body | `{ "provider": "deepseek", "model": "...", ... }` |

- `provider` 是网关控制字段，转发上游前会从 query / body 中移除。
- **模型前缀**：`{ "model": "deepseek/deepseek-flash" }` 会路由到 `deepseek`，并改写为 `deepseek-flash`。
- **模型别名**：通过 `.env` 的 `MODEL_ALIASES` 配置，如
  `MODEL_ALIASES='{"my-chat":{"provider":"deepseek","model":"deepseek-flash"}}'`。
- 未指定且无法推断时使用 `DEFAULT_PROVIDER`。
- multipart 请求（Files / OCR / ASR）没有 JSON body，请用 query 或 `X-Provider` 指定渠道。

### 5.2 能力清单

| 方法                | 路径                                 | 能力                           | DeepSeek 上游              |
| ------------------- | ------------------------------------ | ------------------------------ | -------------------------- |
| POST                | `/v1/chat/completions`             | 对话补全                       | `/chat/completions`      |
| POST                | `/v1/responses`                    | Responses API                  | `/responses`             |
| POST                | `/v1/messages`                     | Messages API（Anthropic 兼容） | `/anthropic/v1/messages` |
| POST                | `/v1/beta/completions`             | FIM 补全（Beta）               | `/beta/completions`      |
| POST                | `/v1/embeddings`                   | 向量嵌入                       | `/embeddings`            |
| GET                 | `/v1/models`                       | 模型列表                       | `/models`                |
| GET                 | `/v1/user/balance`                 | 账户余额                       | `/user/balance`          |
| POST/GET/GET/DELETE | `/v1/files`、`/v1/files/:fileId` | Files API                      | `/files`                 |
| POST                | `/v1/tools/search`                 | 网页搜索                       | `/v1/tools/search`       |
| POST                | `/v1/tools/fetch`                  | 网页抓取                       | `/v1/tools/fetch`        |
| POST                | `/v1/ocr`                          | OCR（multipart）               | `/v1/tools/ocr`          |
| POST                | `/v1/audio/transcriptions`         | 语音识别（multipart）          | `/v1/tools/asr`          |
| POST                | `/v1/audio/speech`                 | 语音合成（返回音频）           | `/v1/tools/tts`          |

> 响应经过**归一化**：JSON / SSE 补充 `provider` 字段，错误统一为
> `{ error: { type, message, code, provider } }`；二进制音频（TTS）原样返回并附加
> `X-Provider` / `X-Model` 头。供应商不支持某能力时返回 `501`。

### 5.3 响应统一

无论上游是哪家供应商，`/v1/*` 的响应都遵循统一约定：

- **JSON**：保留上游字段，顶层补充 `provider`；同时返回响应头
  `X-Provider: <provider>`、`X-Model: <model>`（若有）和 `X-Request-Id`。
- **SSE**：逐行改写 `data:` JSON，补充 `provider`；`event:` / `id:` / `[DONE]` 等行保持不变。
- **错误**：统一为

  ```json
  { "error": { "type": "authentication_error", "message": "...", "code": 401, "provider": "deepseek" } }
  ```

  网关自身错误也使用该结构：未知 provider 为 `unknown_provider`，
  能力不支持为 `unsupported_capability`，上游不可达为 `upstream_unreachable`。
- **二进制音频（TTS）**：原样返回音频流，附加 `X-Provider` / `X-Model` 响应头。

> 供应商特有的字段会**原样保留**（只做新增，不丢弃）；客户端只需依赖上面的统一字段。
> 如需完全原始的上游响应，请使用 `/api/proxy/:provider/*rest`。

### 5.4 示例

```bash
# 默认渠道
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek-flash","messages":[{"role":"user","content":"Say hello."}]}'

# 显式渠道
curl "http://localhost:3000/v1/models?provider=deepseek"

# 模型前缀
curl http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek/deepseek-flash","messages":[{"role":"user","content":"hi"}]}'

# 流式
curl -N http://localhost:3000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek-flash","messages":[{"role":"user","content":"hi"}],"stream":true}'

# 文件上传
curl http://localhost:3000/v1/files \
  -F purpose=user_data \
  -F file=@./demo.pdf

# 语音合成
curl http://localhost:3000/v1/audio/speech \
  -H "Content-Type: application/json" \
  -d '{"text":"你好","voice_id":"stella","format":"wav"}' \
  -o out.wav
```

> OpenAI 兼容 SDK 把 `base_url` 设为 `http://<host>:3000/v1` 即可；
> Anthropic SDK 把 `ANTHROPIC_BASE_URL` 设为 `http://<host>:3000` 即可。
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
