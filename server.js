require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const materialsRoutes = require('./routes/materials');
const projectsRoutes = require('./routes/projects');
const foldersRoutes = require('./routes/folders');
const subscriptionRoutes = require('./routes/subscription');
const adminRoutes = require('./routes/admin');
const fontsRoutes = require('./routes/fonts');

const app = express();
const PORT = process.env.PORT || 3000;

// 信任代理（取得真實 IP）
app.set('trust proxy', 1);  // 只信任第一層代理（Nginx）

// CORS 設定（生產限制 origin，開發允許 localhost）
const allowedOrigins = [
    process.env.APP_URL || 'http://localhost:3000'
];
if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.push('http://localhost:3000', 'http://localhost:3003');
}
app.use(cors({
    origin: (origin, callback) => {
        // 允許無 origin（同源請求、Postman 等）
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('CORS 不允許'));
        }
    },
    credentials: true
}));

// 安全 HTTP 標頭
app.use((req, res, next) => {
    // 防止 MIME 類型嗅探
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // 防止點擊劫持
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    // XSS 過濾器
    res.setHeader('X-XSS-Protection', '1; mode=block');
    // 限制 Referrer 資訊
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // 基本 CSP 策略
    res.setHeader('Content-Security-Policy',
        "default-src 'self'; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com https://cdnjs.cloudflare.com https://fonts.googleapis.com https://js.stripe.com https://cdn.jsdelivr.net; " +
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; " +
        "font-src 'self' https://fonts.gstatic.com; " +
        "img-src 'self' data: blob:; " +
        "frame-src https://js.stripe.com; " +
        "connect-src 'self' https://api.stripe.com"
    );
    next();
});

// Stripe Webhook 專用（必須在 express.json 之前，使用 raw body）
app.use('/api/subscription/webhook', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 首頁 - Landing Page（必須在 static 之前）
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'landing.html'));
});

// 編輯器應用
app.get('/app', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 定價頁面
app.get('/pricing', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'pricing.html'));
});

// 靜態檔案
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API 路由
app.use('/api/auth', authRoutes);
app.use('/api/materials', materialsRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/folders', foldersRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/fonts', fontsRoutes);

// 健康檢查
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 所有其他請求導向編輯器
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Multer 錯誤處理
const multer = require('multer');
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: '檔案大小超過 5MB 限制' });
        }
        return res.status(400).json({ error: `上傳錯誤：${err.message}` });
    }
    if (err.message && err.message.includes('只允許上傳圖片')) {
        return res.status(400).json({ error: err.message });
    }
    console.error('伺服器錯誤:', err);
    res.status(500).json({ error: '伺服器內部錯誤' });
});

// 啟動伺服器
app.listen(PORT, () => {
    console.log(`🚀 價格牌編輯器伺服器啟動於 http://localhost:${PORT}`);
});
