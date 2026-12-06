# ============================================
# 價格牌編輯器 - Docker 生產環境配置
# ============================================

# --- 基礎鏡像 ---
FROM node:18-alpine AS base

# --- 建置階段 ---
FROM base AS builder
WORKDIR /app

# 安裝依賴（利用 Docker 快取層）
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# --- 生產階段 ---
FROM base AS production
WORKDIR /app

# 安裝健康檢查所需的 curl
RUN apk add --no-cache curl

# 從建置階段複製 node_modules
COPY --from=builder /app/node_modules ./node_modules

# 複製應用程式碼
COPY . .

# 建立必要目錄
RUN mkdir -p uploads && chmod 755 uploads

# 建立非 root 用戶（安全最佳實踐）
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs && \
    chown -R nodejs:nodejs /app

# 切換至非 root 用戶
USER nodejs

# 暴露埠口
EXPOSE 3000

# 環境變數
ENV NODE_ENV=production

# 健康檢查
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

# 啟動應用
CMD ["node", "server.js"]
