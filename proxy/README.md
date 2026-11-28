# proxy

Express API proxy that serves AI model metadata (from the repository-level
`ai/` folder) and forwards requests to the upstream DeepSeek API.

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