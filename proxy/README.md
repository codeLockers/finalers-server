# proxy

Express API proxy that serves AI model metadata (from the repository-level
`ai/` folder) and forwards requests to the upstream DeepSeek API.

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

新增平台：新建 `<name>.provider.js` 继承 `BaseProvider`，在 `providers/index.js` 注册一行即可。

> 当前 `BaseProvider.forward()` 为 TODO（返回 501），真正的上游转发逻辑待实现。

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