# Price Tag Editor

A small SaaS-style web app for shops to design and print price tags quickly.
Users sign up, upload materials (images, fonts), compose price tags on a canvas
editor (Fabric.js), organise projects in folders, and export / batch-print them.
Optional Stripe subscriptions unlock paid features; an admin dashboard manages users.

## Architecture

| Layer | Tech | Location |
|-------|------|----------|
| Frontend | Static HTML + vanilla JS, Fabric.js, Tailwind (CDN) | `public/` |
| API server | Node.js 18+, Express | `server.js`, `routes/`, `middleware/` |
| Database | PostgreSQL | `db/schema.sql`, `db/migration_*.sql`, `db/index.js` |
| Billing | Stripe Checkout + webhook | `routes/subscription.js` |
| Email | Resend (verification / password reset) | `routes/auth.js` |
| Container | Dockerfile + docker-compose (app + Postgres) | repository root |

Main routes: `/` (landing), `/app` (editor), `/pricing`, `/api/*` (auth, materials,
projects, folders, subscription, admin, fonts), `/api/health`.

## Setup

```bash
cp .env.example .env      # then fill in the values
npm install
```

### Run with Docker Compose (app + PostgreSQL)

```bash
cp .env.example .env      # set DB_PASSWORD, JWT_SECRET, ADMIN_SECRET at least
docker compose up -d --build
# apply migrations once the DB is up
for f in db/migration_*.sql; do docker exec -i price-tag-db psql -U pricetag -d price_tag_editor < "$f"; done
```

The app is published on `http://localhost:${HOST_PORT:-3000}`.

### Run locally (your own PostgreSQL)

```bash
createdb price_tag_editor
psql price_tag_editor < db/schema.sql
for f in db/migration_*.sql; do psql price_tag_editor < "$f"; done
npm run dev
```

## Environment variables

| Name | Required | Description |
|------|----------|-------------|
| `NODE_ENV` | no | `production` enables strict CORS |
| `PORT` | no | Server port inside the process (default 3000) |
| `HOST_PORT` | no | Host port mapped by docker-compose (default 3000) |
| `DATABASE_URL` | yes (local) | PostgreSQL connection string |
| `DB_PASSWORD` | yes (compose) | Password for the bundled Postgres container |
| `JWT_SECRET` | yes | Random string (32+ chars) for signing tokens |
| `JWT_EXPIRES_IN` | no | Token lifetime (default `7d`) |
| `ADMIN_SECRET` | yes | Secret for admin privilege commands |
| `STRIPE_SECRET_KEY` | for billing | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | for billing | Stripe webhook signing secret |
| `STRIPE_MONTHLY_PRICE_ID` / `STRIPE_YEARLY_PRICE_ID` | for billing | Stripe Price IDs |
| `APP_URL` | yes (prod) | Public base URL (CORS, Stripe redirects, email links) |
| `RESEND_API_KEY` | no | Resend API key; emails are skipped when unset |
| `MAIL_FROM` | no | Sender address for outgoing email |

Support / contact addresses in `public/*.html` are placeholders (`support@example.com`);
replace them with your own before deploying.

## License

MIT — see [LICENSE](LICENSE).

---

## 繁體中文說明

「價格牌編輯器」是給店家快速製作、列印價格牌的網頁工具：註冊登入、上傳素材與字型、
在畫布編輯器排版、以資料夾管理專案並批次輸出；可選用 Stripe 訂閱與管理後台。
後端為 Node.js（Express）＋ PostgreSQL，可用 Docker Compose 一次啟動。

使用方式：複製 `.env.example` 為 `.env` 並填入值，再執行 `docker compose up -d --build`
或 `npm run dev`。所有金鑰與網址都由環境變數提供，原始碼不含任何實際金鑰、主機位址或部署設定。
頁面中的客服信箱為佔位字，部署前請自行替換。授權為 MIT。
