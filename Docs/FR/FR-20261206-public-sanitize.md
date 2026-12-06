# FR-20261206：公開版去敏感化（price-tag）

## 1. 這次改了什麼
- 移除部署／維運相關檔案：`deploy.sh`、`backup.sh`、`DEPLOY.md`、`PRE_DEPLOY_CHECKLIST.md`、`NOTE-RETIRED.md`（內含主機連線方式、SSH 連接埠、本機路徑、主機商與備份位置）。
- 移除開發輔助工具資料夾 `.agent/`（第三方 UI 設計技能包，含 `__pycache__` 編譯檔與本機路徑）與其產出的 `design_system_reference.txt`。
- 移除 `.env.production.example`，改為 `.env.example`（只列變數名與說明，不含任何值）。
- 程式中寫死的正式網域改為環境變數：`APP_URL` 預設值改成 `http://localhost:3000`；寄件者改讀新的 `MAIL_FROM`，預設為 `noreply@example.com`。
- 前端頁面（landing、pricing、terms、privacy）的客服信箱改為 `support@example.com` 佔位字。
- `docker-compose.yml`：`env_file` 改讀 `.env`；對外連接埠改成 `${HOST_PORT:-3000}`；新增 `MAIL_FROM`。
- `project_progress_plan.md`：移除本機專案路徑與部署腳本引用。
- 新增 `README.md`、`LICENSE`（MIT）、本 FR；重寫 `.gitignore`、`.dockerignore`。

## 2. 為什麼要改
準備以全新歷史公開成 `rabbitvillage/price-tag-clean`，必須去除主機位址、連接埠、本機路徑、正式網域、業主信箱等可識別資訊。

## 3. 修改前行為
- 未設定 `APP_URL` 時，CORS 允許來源、Stripe 跳轉與驗證信連結預設指向業主正式網域。
- 驗證信／重設密碼信寄件者寫死為業主網域信箱。
- docker-compose 讀 `.env.production`，對外連接埠固定。
- 附帶一鍵部署與遠端備份腳本，直接連線到特定主機。

## 4. 修改後行為
- 未設定 `APP_URL` 時預設為 `http://localhost:3000`；正式環境必須自行設定 `APP_URL`。
- 寄件者由 `MAIL_FROM` 決定，未設定時用 `noreply@example.com`。
- docker-compose 讀 `.env`，對外連接埠由 `HOST_PORT` 決定（預設 3000）。
- 不再附帶任何部署或備份腳本。

## 5. 影響檔案
`server.js`、`routes/auth.js`、`docker-compose.yml`、`public/landing.html`、`public/pricing.html`、`public/terms.html`、`public/privacy.html`、`project_progress_plan.md`、`.gitignore`、`.dockerignore`、`.env.example`（新）、`README.md`（新）、`LICENSE`（新）；移除檔案見第 1 點。

## 6. 是否影響交易、下單、風控或資料判斷
不影響。本專案為價格牌編輯工具，無交易或下單功能；Stripe 訂閱邏輯未改，只是金鑰與網址全部由環境變數提供。資料庫結構與 API 行為不變。
