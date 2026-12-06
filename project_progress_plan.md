# 💰 價格牌編輯器 — 專案進度規劃

> **專案位置**: repository root
> **技術棧**: Node.js (Express) + PostgreSQL + Fabric.js + Tailwind CSS (CDN)
> **部署方式**: Docker Compose + Nginx Proxy Manager
> **審閱日期**: 2026-02-10

---

## 一、專案架構總覽

```mermaid
graph TD
    subgraph Frontend["前端 (純靜態)"]
        LP["Landing Page<br/>landing.html"]
        APP["編輯器 SPA<br/>index.html"]
        JS["JS 模組群"]
        CSS["style.css<br/>東方暖色系統"]
    end

    subgraph Backend["後端 (Express)"]
        SRV["server.js"]
        AUTH_R["routes/auth.js"]
        MAT_R["routes/materials.js"]
        PRJ_R["routes/projects.js"]
        FOL_R["routes/folders.js"]
        MW["middleware/<br/>auth + rateLimit"]
    end

    subgraph Database["PostgreSQL"]
        USERS["users"]
        MATERIALS["materials"]
        PROJECTS["projects"]
        FOLDERS["folders"]
    end

    subgraph DevOps["部署"]
        DOCK["Dockerfile"]
        COMP["docker-compose.yml"]
        DEP["(deploy scripts removed)"]
    end

    LP -->|"/app"| APP
    APP --> JS
    JS -->|"fetch API"| SRV
    SRV --> AUTH_R & MAT_R & PRJ_R & FOL_R
    AUTH_R & MAT_R & PRJ_R & FOL_R --> MW
    AUTH_R --> USERS
    MAT_R --> MATERIALS
    PRJ_R --> PROJECTS
    FOL_R --> FOLDERS
    DOCK --> COMP
```

---

## 二、模組完成度一覽

| 模組 | 檔案 | 狀態 | 說明 |
|------|------|:----:|------|
| **Landing Page** | `public/landing.html` | ✅ 完成 | 琥珀金主題、痛點對比、價格方案、CTA |
| **會員系統** | `routes/auth.js` + `middleware/auth.js` | ✅ 完成 | 註冊/登入/JWT/密碼驗證/速率限制 |
| **Canvas 編輯器** | `public/js/editor.js` | ✅ 完成 | Fabric.js 模板、拖拉、吸附輔助線、圖層管理 |
| **專案管理** | `routes/projects.js` + `public/js/projects.js` | ✅ 完成 | CRUD + 資料夾分類 + 縮圖 |
| **資料夾管理** | `routes/folders.js` | ✅ 完成 | 新增/重命名/刪除/移動專案 |
| **素材庫** | `routes/materials.js` + `public/js/materials.js` | ✅ 完成 | 上傳(含 magic bytes 驗證)/分類/刪除/套用 |
| **批量導入** | `public/js/batch.js` | ✅ 完成 | CSV 解析 → 逐筆生成價格牌 → 打包下載 |
| **作品畫廊** | `public/js/gallery.js` | ✅ 完成 | 搜尋/排序/多選/批量匯出 |
| **API 封裝** | `public/js/api.js` | ✅ 完成 | 統一 fetch 封裝 + JWT 管理 |
| **CSS 設計系統** | `public/css/style.css` | ✅ 完成 | 東方現代風格、暖色 Modal 覆蓋、1020 行 |
| **Docker 部署** | `Dockerfile` + `docker-compose.yml` | ✅ 完成 | 多階段建置、非 root、健康檢查 |
| **部署文件** | 已自公開版移除 | — | 改以 README 的 Docker Compose 說明為準 |

---

## 三、觀察與技術債

### 🔴 高優先 (影響使用者體驗)

| # | 項目 | 說明 |
|---|------|------|
| **D1** | **登入/註冊表單色系不一致** | `index.html` 的 auth 表單仍使用 `slate-800/700` 深色系，與暖色系 CSS 系統衝突。label 用 `text-slate-300`、input 用 `bg-slate-800/50`，在暖色背景上顯示異常 |
| **D2** | **編輯器 header 與側欄色系不一致** | header 使用 `bg-slate-900/80`，側欄使用 `bg-slate-900/50`，尚未與暖色系統對齊 |
| **D3** | **缺少 Responsive 設計** | 編輯器頁面無行動端適配，header 按鈕群在小螢幕會溢出 |
| **D4** | **缺少載入狀態與錯誤處理 UI** | API 呼叫無全域 loading spinner；多處 `catch` 只 `console.error` 未給使用者回饋 |

### 🟡 中優先 (功能完善)

| # | 項目 | 說明 |
|---|------|------|
| **D5** | **「智慧模板」功能未實作** | Landing Page 已預告但標記「即將推出」，尚無程式碼 |
| **D6** | **付費方案未實作** | 三個定價方案 (免費/$299/企業) 均直接連到 `/app`，無訂閱/付款機制 |
| **D7** | **缺少模板庫** | 編輯器只有一種固定模板版型，landing page 宣稱的「內建專業版型」尚不足 |
| **D8** | **匯出解析度未區分** | Landing Page 提到「高解析度匯出」為 Pro 功能，但目前所有用戶均可匯出相同品質 |
| **D9** | **缺少 Undo/Redo** | Canvas 編輯器無撤銷/重做功能 |
| **D10** | **缺少自動儲存** | 需手動點「儲存」，無定時自動儲存機制 |

### 🟢 低優先 (品質提升)

| # | 項目 | 說明 |
|---|------|------|
| **D11** | **CSP 策略使用 unsafe-inline/eval** | 安全性可改善，待前端不依賴 inline script 後可收緊 |
| **D12** | **無單元/整合測試** | 整個專案缺少測試檔案 |
| **D13** | **JWT Secret 開發環境硬編碼** | `.env` 中使用弱 secret，雖部署有 `.env.production.example`，但仍需注意 |
| **D14** | **Rate Limiter 使用記憶體儲存** | 若多實例部署會失效，應改用 Redis |
| **D15** | **缺少 Git 版本控制** | 專案目錄下無 `.git`，僅有 `.gitignore` |

---

## 四、進度規劃路線圖

```mermaid
gantt
    title 價格牌編輯器開發路線圖
    dateFormat YYYY-MM-DD
    axisFormat %m/%d

    section Phase 1：UX 修正
    登入/編輯器暖色系對齊     :p1a, 2026-02-11, 2d
    全域 Loading / Error UI   :p1b, after p1a, 2d
    自動儲存機制              :p1c, after p1b, 1d
    Undo/Redo 功能            :p1d, after p1c, 2d

    section Phase 2：核心功能
    多模板庫                  :p2a, after p1d, 3d
    模板市集（瀏覽/套用）      :p2b, after p2a, 2d
    自訂尺寸支援              :p2c, after p2b, 2d
    更豐富文字編輯             :p2d, after p2c, 2d

    section Phase 3：商業化
    會員方案/權限系統          :p3a, after p2d, 3d
    付費訂閱（金流串接）       :p3b, after p3a, 5d
    用量限制（專案數/匯出）    :p3c, after p3b, 2d

    section Phase 4：品質強化
    單元/E2E 測試              :p4a, after p3c, 3d
    Git 版控初始化             :p4b, after p4a, 1d
    CI/CD Pipeline            :p4c, after p4b, 2d
    響應式/行動端適配          :p4d, after p4c, 3d
```

---

## 五、分階段細節

### Phase 1：UX / UI 修正 ⏱ 預估 7 天

> **目標**：讓現有功能的使用體驗達到一致且專業的水準

| 任務 | 涉及檔案 | 優先級 |
|------|----------|:------:|
| 登入/註冊表單改為暖色系 | `public/index.html` (auth-view) | 🔴 |
| 編輯器 header + sidebar 暖色對齊 | `public/index.html` (editor-view) + `style.css` | 🔴 |
| 全域 Loading Spinner 組件 | `public/js/app.js` + `style.css` | 🔴 |
| API 錯誤統一 Toast 回饋 | `public/js/api.js` `request()` 方法 | 🔴 |
| 自動儲存 (每 60 秒 debounce) | `public/js/editor.js` | 🟡 |
| Undo/Redo 歷史棧 | `public/js/editor.js` | 🟡 |

---

### Phase 2：核心功能擴充 ⏱ 預估 9 天

> **目標**：提供更多模板選擇與編輯彈性，滿足 Landing Page 所宣稱的功能

| 任務 | 說明 |
|------|------|
| 建立模板資料結構 | 設計 JSON Schema 定義模板欄位、佈局、樣式 |
| 內建 5~8 款模板 | 特價牌、會員價、限量、週年慶、Buy 1 Get 1 等 |
| 模板選擇 UI | 新建/切換專案時可選擇模板 |
| 自訂畫布尺寸 | A4/A5/名片/自訂 px，影響 `canvasWidth` / `canvasHeight` |
| 文字樣式面板 | 字型選擇器、對齊、行距、字間距 |

---

### Phase 3：商業化 ⏱ 預估 10 天

> **目標**：實現 Landing Page 上的定價模型

| 任務 | 說明 |
|------|------|
| 會員 tier 欄位 | `users` 表新增 `plan` 欄位 (free / pro / enterprise) |
| 權限中間件 | 根據 plan 限制專案數量、匯出解析度、批量功能 |
| 第三方金流 | 串接綠界 / 藍新，處理訂閱週期 |
| 訂閱管理頁面 | 顯示當前方案、升級/降級、發票 |

---

### Phase 4：品質與擴展 ⏱ 預估 9 天

> **目標**：建立工程品質基礎，為長期維護做準備

| 任務 | 說明 |
|------|------|
| Git 初始化 + remote | `git init` → 推送至 GitHub/GitLab |
| 單元測試 (Jest) | 覆蓋 auth / projects / materials / folders 路由 |
| E2E 測試 (Playwright) | 登入 → 建立專案 → 編輯 → 儲存 → 匯出 流程 |
| CI/CD | GitHub Actions: lint → test → docker build → deploy |
| 響應式設計 | 至少支援 tablet (768px+)，編輯器 toolbar 改為底部抽屜 |
| Redis Rate Limiter | 替換記憶體 Map，支援多實例 |

---

## 六、即時可執行的 Quick Wins

以下是 **不需架構變動、可立即改善** 的項目：

1. **🎨 統一 Auth 表單顏色** — 將 `index.html` auth-view 內的 `slate-*` class 全部改為暖色系 (已有 CSS 覆蓋系統支援)
2. **💾 自動儲存** — `editor.js` 加入 `setInterval` + debounce，每分鐘呼叫 `save()`
3. **🔔 API 錯誤 Toast** — `api.js` 的 `request()` 中 catch 後呼叫 `App.showToast(err.message, 'error')`
4. **📦 初始化 Git** — `git init && git add . && git commit -m "init"`
5. **🛡️ CSP 收緊** — 移除 `unsafe-eval`，Tailwind CDN 改為 build-time CLI

---

> 💡 **建議優先處理 Phase 1**，確保現有已部署版本的視覺一致性與基本體驗，再逐步擴充功能與商業化。
