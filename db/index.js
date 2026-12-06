const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // 多用戶優化配置
    max: 20,                    // 最大連線數（預設 10）
    idleTimeoutMillis: 30000,   // 閒置連線 30 秒後釋放
    connectionTimeoutMillis: 5000 // 連線超時 5 秒
});

// 測試連線
pool.on('connect', () => {
    console.log('✓ PostgreSQL 連線成功');
});

pool.on('error', (err) => {
    console.error('✗ PostgreSQL 連線錯誤:', err);
});

module.exports = {
    query: (text, params) => pool.query(text, params),
    pool
};
