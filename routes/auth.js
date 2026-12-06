const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const authMiddleware = require('../middleware/auth');
const { loginRateLimiter, clearLoginAttempts } = require('../middleware/rateLimit');
const crypto = require('crypto');
const { Resend } = require('resend');

let resend = null;
if (process.env.RESEND_API_KEY) {
    resend = new Resend(process.env.RESEND_API_KEY);
}

const APP_URL = process.env.APP_URL || 'http://localhost:3000';

async function sendVerificationEmail(email, token) {
    if (!resend) {
        console.warn('⚠️ RESEND_API_KEY is not set. Skipping verification email to:', email);
        return;
    }
    const verifyUrl = `${APP_URL}/verify.html?token=${token}`;
    await resend.emails.send({
        from: process.env.MAIL_FROM || '價格牌編輯器 <noreply@example.com>',
        to: email,
        subject: '請驗證您的 價格牌編輯器 帳號',
        html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; color: #1c1c1e; line-height: 1.6; border: 1px solid #e5e5ea; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
                <div style="background-color: #f2f2f7; padding: 24px; text-align: center; border-bottom: 1px solid #e5e5ea;">
                    <img src="${APP_URL}/images/icon.png" alt="Logo" style="width: 48px; height: 48px; border-radius: 12px; margin-bottom: 12px;">
                    <h2 style="margin: 0; font-size: 20px; font-weight: 600; color: #1c1c1e;">歡迎加入 價格牌編輯器</h2>
                </div>
                <div style="padding: 32px 24px;">
                    <p style="margin-top: 0; font-size: 16px;">您好！</p>
                    <p style="font-size: 16px; color: #3a3a3c;">非常感謝您的註冊。為了保障您的帳戶安全，請點擊下方按鈕以啟用您的會員帳號：</p>
                    
                    <div style="text-align: center; margin: 32px 0;">
                        <a href="${verifyUrl}" style="background-color: #007aff; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 16px; display: inline-block;">啟用我的帳號</a>
                    </div>
                    
                    <p style="font-size: 14px; color: #8e8e93; margin-bottom: 8px;">如果按鈕無法點擊，您也可以嘗試直接複製並貼上以下連結至瀏覽器：</p>
                    <p style="word-break: break-all; color: #007aff; font-size: 13px; margin-top: 0; background-color: #f2f2f7; padding: 12px; border-radius: 8px;"><a href="${verifyUrl}" style="color: #007aff; text-decoration: none;">${verifyUrl}</a></p>
                </div>
                <div style="background-color: #f2f2f7; padding: 20px 24px; text-align: center; border-top: 1px solid #e5e5ea;">
                    <p style="margin: 0; font-size: 12px; color: #8e8e93;">若您未曾註冊此帳號，請直接忽略或刪除此封信件。</p>
                    <p style="margin: 8px 0 0; font-size: 12px; color: #8e8e93;">© 2026 價格牌編輯器. All rights reserved.</p>
                </div>
            </div>
        `
    });
}

async function sendResetPasswordEmail(email, token) {
    if (!resend) {
        console.warn('⚠️ RESEND_API_KEY is not set. Skipping reset password email to:', email);
        return;
    }
    const resetUrl = `${APP_URL}/reset-password.html?token=${token}`;
    await resend.emails.send({
        from: process.env.MAIL_FROM || '價格牌編輯器 <noreply@example.com>',
        to: email,
        subject: '重設您的 價格牌編輯器 密碼',
        html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; color: #1c1c1e; line-height: 1.6; border: 1px solid #e5e5ea; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
                <div style="background-color: #f2f2f7; padding: 24px; text-align: center; border-bottom: 1px solid #e5e5ea;">
                    <img src="${APP_URL}/images/icon.png" alt="Logo" style="width: 48px; height: 48px; border-radius: 12px; margin-bottom: 12px;">
                    <h2 style="margin: 0; font-size: 20px; font-weight: 600; color: #1c1c1e;">密碼重設請求</h2>
                </div>
                <div style="padding: 32px 24px;">
                    <p style="margin-top: 0; font-size: 16px;">您好！</p>
                    <p style="font-size: 16px; color: #3a3a3c;">系統收到了重設密碼的請求。若這是您本人操作，請點擊下方按鈕以設定新密碼：</p>
                    
                    <div style="text-align: center; margin: 32px 0;">
                        <a href="${resetUrl}" style="background-color: #007aff; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: 600; font-size: 16px; display: inline-block;">重設我的密碼</a>
                    </div>
                    
                    <p style="font-size: 14px; color: #8e8e93; margin-bottom: 8px;">如果按鈕無法點擊，您也可以嘗試直接複製並貼上以下連結至瀏覽器：</p>
                    <p style="word-break: break-all; color: #007aff; font-size: 13px; margin-top: 0; background-color: #f2f2f7; padding: 12px; border-radius: 8px;"><a href="${resetUrl}" style="color: #007aff; text-decoration: none;">${resetUrl}</a></p>
                    
                    <p style="font-size: 14px; color: #ff3b30; margin-top: 24px;">此連結將在 1 小時後失效。若您並未要求重設密碼，請直接忽略此信件，您的帳戶將保持安全狀態。</p>
                </div>
                <div style="background-color: #f2f2f7; padding: 20px 24px; text-align: center; border-top: 1px solid #e5e5ea;">
                    <p style="margin: 0; font-size: 12px; color: #8e8e93;">© 2026 價格牌編輯器. All rights reserved.</p>
                </div>
            </div>
        `
    });
}

// IP 防洗試用設定 - 提高至 20 避免正常用戶被誤擋 (如同辦公室、學校或熱門路由器)
const MAX_ACCOUNTS_PER_IP = 20;

/**
 * 取得客戶端真實 IP
 * 支援反向代理（Nginx / Docker）
 */
function getClientIP(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
        return forwarded.split(',')[0].trim();
    }
    return req.headers['x-real-ip'] || req.connection.remoteAddress || req.ip;
}

/**
 * 密碼強度驗證
 * - 至少 8 個字元
 * - 至少包含一個數字
 * - 至少包含一個英文字母
 */
function validatePassword(password) {
    if (!password || password.length < 8) {
        return { valid: false, message: '密碼長度至少需 8 個字元' };
    }
    if (!/[0-9]/.test(password)) {
        return { valid: false, message: '密碼必須包含至少一個數字' };
    }
    if (!/[a-zA-Z]/.test(password)) {
        return { valid: false, message: '密碼必須包含至少一個英文字母' };
    }
    return { valid: true };
}

/**
 * 檢查同 IP 是否已有過多帳號（防洗試用）
 */
async function checkIPAbuse(ip) {
    // 檢查同 IP 已註冊的帳號數
    const registerResult = await db.query(
        'SELECT COUNT(DISTINCT id) as count FROM users WHERE registration_ip = $1',
        [ip]
    );
    const registeredCount = parseInt(registerResult.rows[0].count);

    if (registeredCount >= MAX_ACCOUNTS_PER_IP) {
        return { blocked: true, reason: 'registration' };
    }

    // 檢查同 IP 登入過的不同帳號數
    const loginResult = await db.query(
        'SELECT COUNT(DISTINCT user_id) as count FROM ip_login_logs WHERE ip_address = $1',
        [ip]
    );
    const loginAccountCount = parseInt(loginResult.rows[0].count);

    if (loginAccountCount >= MAX_ACCOUNTS_PER_IP) {
        return { blocked: true, reason: 'login' };
    }

    return { blocked: false };
}

// 檢查 IP 是否被封鎖（供前端查詢）
router.get('/check-ip', async (req, res) => {
    try {
        const ip = getClientIP(req);
        const abuse = await checkIPAbuse(ip);
        res.json({ registrationAvailable: !abuse.blocked });
    } catch (err) {
        console.error('IP 檢查錯誤:', err);
        res.json({ registrationAvailable: true }); // 錯誤時允許
    }
});

// 註冊
router.post('/register', async (req, res) => {
    try {
        const { email, password, storeName } = req.body;
        const ip = getClientIP(req);

        if (!email || !password) {
            return res.status(400).json({ error: '請提供 Email 與密碼' });
        }

        // IP 防洗試用檢查
        const abuse = await checkIPAbuse(ip);
        if (abuse.blocked) {
            return res.status(403).json({
                error: '系統維護中，暫時無法註冊新帳號',
                code: 'REGISTRATION_BLOCKED'
            });
        }

        // 密碼強度驗證
        const passwordValidation = validatePassword(password);
        if (!passwordValidation.valid) {
            return res.status(400).json({ error: passwordValidation.message });
        }

        // 檢查 Email 是否已存在
        const existingUser = await db.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (existingUser.rows.length > 0) {
            return res.status(400).json({ error: 'Email 已被註冊' });
        }

        // 加密密碼
        const passwordHash = await bcrypt.hash(password, 10);
        const verifyToken = crypto.randomBytes(32).toString('hex');

        // 建立用戶（含 IP 記錄與預設試用狀態）
        const result = await db.query(
            `INSERT INTO users (email, password_hash, store_name, registration_ip, subscription_plan, subscription_status, email_verify_token, is_email_verified) 
             VALUES ($1, $2, $3, $4, 'trial', 'trial', $5, false) 
             RETURNING id, email, store_name, subscription_plan, subscription_status, is_email_verified, created_at`,
            [email, passwordHash, storeName || null, ip, verifyToken]
        );

        const user = result.rows[0];

        // 記錄 IP 登入
        await db.query(
            'INSERT INTO ip_login_logs (ip_address, user_id) VALUES ($1, $2)',
            [ip, user.id]
        );

        // 發送驗證信 (非阻塞)
        sendVerificationEmail(email, verifyToken).catch(err => {
            console.error('Failed to send verification email to:', email, err);
        });

        // 註冊成功不再直接核發 token，必須先驗證信箱
        res.status(201).json({
            message: '註冊成功',
            requireVerification: true,
            user: {
                id: user.id,
                email: user.email,
                storeName: user.store_name,
                is_email_verified: user.is_email_verified
            }
        });
    } catch (err) {
        console.error('註冊錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 登入（套用速率限制）
router.post('/login', loginRateLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;
        const ip = getClientIP(req);

        if (!email || !password) {
            return res.status(400).json({ error: '請提供 Email 與密碼' });
        }

        // 查詢用戶
        const result = await db.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Email 或密碼錯誤' });
        }

        const user = result.rows[0];

        // 檢查停權狀態
        if (user.is_banned) {
            return res.status(403).json({ error: '您的帳號已被停權，如有疑問請聯繫客服' });
        }

        // 檢查信箱驗證狀態
        if (user.is_email_verified === false) {
            return res.status(403).json({
                error: '信箱尚未驗證，請至信箱點擊驗證連結',
                code: 'EMAIL_UNVERIFIED'
            });
        }

        // 驗證密碼
        const validPassword = await bcrypt.compare(password, user.password_hash);

        if (!validPassword) {
            return res.status(401).json({ error: 'Email 或密碼錯誤' });
        }

        // 登入成功，清除該 IP 的嘗試記錄
        clearLoginAttempts(req);

        // 記錄 IP 登入（防洗試用追蹤）
        await db.query(
            `INSERT INTO ip_login_logs (ip_address, user_id) 
             VALUES ($1, $2)`,
            [ip, user.id]
        );

        // 產生 JWT
        const token = jwt.sign(
            { id: user.id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        res.json({
            message: '登入成功',
            user: {
                id: user.id,
                email: user.email,
                storeName: user.store_name,
                subscriptionPlan: user.subscription_plan || 'trial',
                subscriptionStatus: user.subscription_status || 'trial'
            },
            token
        });
    } catch (err) {
        console.error('登入錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 取得當前用戶資訊
router.get('/me', authMiddleware, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT id, email, store_name, subscription_plan, subscription_status, 
                    subscription_expires_at, created_at, is_banned 
             FROM users WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '用戶不存在' });
        }

        const user = result.rows[0];
        res.json({
            id: user.id,
            email: user.email,
            storeName: user.store_name,
            subscriptionPlan: user.subscription_plan || 'trial',
            subscriptionStatus: user.subscription_status || 'trial',
            subscriptionExpiresAt: user.subscription_expires_at,
            createdAt: user.created_at,
            isBanned: user.is_banned
        });
    } catch (err) {
        console.error('取得用戶錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 驗證信箱 (點擊信中連結)
router.post('/verify-email', async (req, res) => {
    try {
        const { token } = req.body;
        if (!token) return res.status(400).json({ error: '驗證碼無效' });

        const result = await db.query(
            'UPDATE users SET is_email_verified = true, email_verify_token = null WHERE email_verify_token = $1 RETURNING id, email',
            [token]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({ error: '無效或已過期的驗證碼' });
        }

        res.json({ message: '信箱驗證成功', email: result.rows[0].email });
    } catch (err) {
        console.error('驗證信箱錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 重發驗證信
router.post('/resend-verification', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ error: '請提供 Email' });

        const result = await db.query(
            'SELECT id, is_email_verified FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            // 為了安全性，不管存在與否都回傳相同訊息，防暴雪偵測
            return res.json({ message: '如果信箱存在，驗證信已寄出' });
        }

        const user = result.rows[0];
        if (user.is_email_verified) {
            return res.status(400).json({ error: '該信箱已經通過驗證，請直接登入' });
        }

        // 更新 token
        const verifyToken = crypto.randomBytes(32).toString('hex');
        await db.query(
            'UPDATE users SET email_verify_token = $1 WHERE id = $2',
            [verifyToken, user.id]
        );

        // 重新發送信件 (非阻塞)
        sendVerificationEmail(email, verifyToken).catch(err => {
            console.error('Failed to resend verification email to:', email, err);
        });

        res.json({ message: '驗證信已重新發送，請至信箱確認' });
    } catch (err) {
        console.error('重發驗證信錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 忘記密碼
router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ error: '請提供 Email' });

        const result = await db.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            // 安全性設計：即使信箱不存在也回傳成功，避免探測信箱是否存在
            return res.json({ message: '如果信箱存在，密碼重設信已寄出' });
        }

        const user = result.rows[0];

        // 生成重設用的 Token
        const resetToken = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1); // 1 小時後失效

        await db.query(
            'UPDATE users SET reset_password_token = $1, reset_password_expires_at = $2 WHERE id = $3',
            [resetToken, expiresAt, user.id]
        );

        // 發送重設信件 (非阻塞)
        sendResetPasswordEmail(email, resetToken).catch(err => {
            console.error('Failed to send reset password email to:', email, err);
        });

        res.json({ message: '密碼重設信已寄出，請至信箱確認。請注意，信件可能需要幾分鐘才會送達，也請檢查垃圾信件匣。' });
    } catch (err) {
        console.error('忘記密碼錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 重設密碼
router.post('/reset-password', async (req, res) => {
    try {
        const { token, newPassword } = req.body;
        if (!token || !newPassword) return res.status(400).json({ error: '驗證碼或密碼無效' });

        // 密碼強度驗證
        const passwordValidation = validatePassword(newPassword);
        if (!passwordValidation.valid) {
            return res.status(400).json({ error: passwordValidation.message });
        }

        // 檢查 Token
        const result = await db.query(
            'SELECT id, reset_password_expires_at FROM users WHERE reset_password_token = $1',
            [token]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({ error: '無效的驗證碼' });
        }

        const user = result.rows[0];

        // 檢查是否過期
        if (new Date() > new Date(user.reset_password_expires_at)) {
            return res.status(400).json({ error: '驗證碼已過期，請重新申請' });
        }

        // 更新密碼
        const passwordHash = await bcrypt.hash(newPassword, 10);
        await db.query(
            'UPDATE users SET password_hash = $1, reset_password_token = null, reset_password_expires_at = null WHERE id = $2',
            [passwordHash, user.id]
        );

        res.json({ message: '密碼重設成功，請使用新密碼登入' });
    } catch (err) {
        console.error('重設密碼錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

module.exports = router;
