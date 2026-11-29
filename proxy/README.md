# proxy

Express API proxy that serves AI model metadata (from `resources/jsons/`)
and forwards requests to the upstream DeepSeek API.

> 接口文档：[docs/API.md](docs/API.md)

## Structure

```
proxy/
├── src/
│   ├── app.js                 # Express app factory (used by tests + server)
│   ├── server.js              # bootstrap: create app, listen, graceful shutdown
│   ├── config/                # env loading + config defaults
│   ├── constants/             # shared constants (route prefixes, codes...)
│   ├── routes/                # route definitions (thin, mount controllers)
│   ├── controllers/           # HTTP layer: parse request, shape response
│   ├── services/              # business logic / upstream clients
│   ├── middlewares/           # express middleware (logging, errors, 404...)
│   └── utils/                 # helpers (logger, AppError...)
├── tests/                     # node:test suites
├── .env.example               # copy to .env and fill in secrets
├── nodemon.json               # dev watcher config
└── package.json
```

Layering rule: **routes → controllers → services**. Controllers never contain
business logic; services never touch `req`/`res`.

## API 转发（providers）

转发功能按「平台」抽象，便于后续接入 OpenAI 等其他平台：

- `src/providers/base.provider.js` — 提供方基类，约定 `buildHeaders` / `resolveUrl` / `forward`
- `src/providers/<platform>.provider.js` — 各平台实现，如 `deepseek.provider.js`
- `src/providers/index.js` — 注册表，`getProvider(name)` 按标识取实例（未知返回 404）
- `src/services/forward.service.js` — 与平台无关的转发编排
- 路由：`ALL /api/proxy/:provider/*rest`（如 `POST /api/proxy/deepseek/chat/completions`）
- 1:1 镜像：`/deepseek` 前缀下的 DeepSeek 官方接口，如 `/deepseek/chat/completions`、
  `/deepseek/responses`、`/deepseek/anthropic/v1/messages`、`/deepseek/beta/completions`、
  `/deepseek/models`、`/deepseek/user/balance`、`/deepseek/files`、`/deepseek/v1/tools/*`
  （见 [docs/API.md](docs/API.md)）

新增平台：新建 `<name>.provider.js` 继承 `BaseProvider`，在 `providers/index.js` 注册一行即可。

## 日志

- 分级日志：`debug < info < warn < error`，由 `.env` 的 `LOG_LEVEL` 控制（默认 `info`）。
- 双输出：控制台（人类可读）+ 文件（JSON Lines），文件按天滚动到 `logs/app-YYYY-MM-DD.log`。
  `LOG_TO_FILE=false` 可关闭文件输出，`LOG_DIR` 可改目录。
- 请求关联：每个请求分配 `X-Request-Id`（客户端可自带），同一请求的访问日志 / 错误日志都带 `requestId`。
- 访问日志：记录方法、路径、状态码、耗时、IP、UA；按状态码分级（5xx→error，4xx→warn）。
- 错误日志：`error-handler` 记录错误消息、请求上下文与堆栈；`uncaughtException` / `unhandledRejection` 也有兜底日志。

> 排查示例：`grep '"requestId":"<id>"' logs/app-*.log` 即可拉出某个请求的全部日志。

## Scripts

| command        | description                          |
| -------------- | ------------------------------------ |
| `npm start`    | run the server (`src/server.js`)     |
| `npm run dev`  | run with nodemon (watch `src/`)      |
| `npm test`     | run tests with the built-in runner   |

## Setup

```bash
cp .env.example .env      # then fill in DEEPSEEK_API_KEY
npm install
npm run dev
```

Health check: `GET /health` → `{ "status": "ok" }`.