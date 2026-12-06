/**
 * 登入速率限制中間件
 * 防止暴力破解攻擊
 */

// 儲存 IP 嘗試記錄
const loginAttempts = new Map();

// 配置
const MAX_ATTEMPTS = 5;           // 最大嘗試次數
const WINDOW_MS = 15 * 60 * 1000; // 15 分鐘窗口
const BLOCK_MS = 15 * 60 * 1000;  // 封鎖時間

/**
 * 取得客戶端 IP
 */
function getClientIP(req) {
    return req.headers['x-forwarded-for']?.split(',')[0]?.trim()
        || req.socket?.remoteAddress
        || 'unknown';
}

/**
 * 清理過期記錄
 */
function cleanupExpiredAttempts() {
    const now = Date.now();
    for (const [ip, data] of loginAttempts.entries()) {
        if (now - data.firstAttempt > WINDOW_MS) {
            loginAttempts.delete(ip);
        }
    }
}

// 每 5 分鐘清理一次
setInterval(cleanupExpiredAttempts, 5 * 60 * 1000);

/**
 * 登入速率限制中間件
 */
function loginRateLimiter(req, res, next) {
    const ip = getClientIP(req);
    const now = Date.now();

    let record = loginAttempts.get(ip);

    // 檢查是否在封鎖期
    if (record && record.blockedUntil && now < record.blockedUntil) {
        const remainingSeconds = Math.ceil((record.blockedUntil - now) / 1000);
        return res.status(429).json({
            error: `登入嘗試次數過多，請在 ${remainingSeconds} 秒後重試`,
            retryAfter: remainingSeconds
        });
    }

    // 重置過期記錄
    if (record && now - record.firstAttempt > WINDOW_MS) {
        record = null;
        loginAttempts.delete(ip);
    }

    // 初始化或增加計數
    if (!record) {
        record = { attempts: 0, firstAttempt: now, blockedUntil: null };
        loginAttempts.set(ip, record);
    }

    record.attempts++;

    // 超過限制則封鎖
    if (record.attempts > MAX_ATTEMPTS) {
        record.blockedUntil = now + BLOCK_MS;
        return res.status(429).json({
            error: '登入嘗試次數過多，請稍後再試',
            retryAfter: Math.ceil(BLOCK_MS / 1000)
        });
    }

    next();
}

/**
 * 登入成功時清除記錄
 */
function clearLoginAttempts(req) {
    const ip = getClientIP(req);
    loginAttempts.delete(ip);
}

module.exports = {
    loginRateLimiter,
    clearLoginAttempts
};
