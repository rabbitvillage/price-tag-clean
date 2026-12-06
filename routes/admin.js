const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

// ===== 字型上傳目錄 =====
const fontsDir = path.join(__dirname, '..', 'uploads', 'fonts');
if (!fs.existsSync(fontsDir)) {
    fs.mkdirSync(fontsDir, { recursive: true });
}

// ===== Multer 設定：字型檔上傳 =====
const ALLOWED_FONT_EXTS = ['.woff2', '.woff', '.ttf', '.otf'];
const fontUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024 }, // 20MB（字型檔通常較大）
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ALLOWED_FONT_EXTS.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('只允許上傳字型檔案 (.woff2, .woff, .ttf, .otf)'));
        }
    }
});

/**
 * Admin 密鑰驗證中介層
 * 使用 .env 中的 ADMIN_SECRET，與 JWT 認證獨立
 */
function adminAuth(req, res, next) {
    const secret = req.body.secret;
    const adminSecret = process.env.ADMIN_SECRET;

    if (!adminSecret) {
        return res.status(503).json({ error: '管理員功能未設定' });
    }

    if (!secret || secret !== adminSecret) {
        return res.status(403).json({ error: '無效的管理員密鑰' });
    }

    next();
}

// ==========================================
//  帳號特權管理
// ==========================================

/**
 * POST /api/admin/grant-privilege
 * 授予指定帳號特權模式（跳過金流，完整功能）
 */
router.post('/grant-privilege', adminAuth, async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ error: '請提供 email' });
        }

        const userResult = await db.query(
            'SELECT id, email, subscription_plan, subscription_status FROM users WHERE email = $1',
            [email]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: `找不到帳號：${email}` });
        }

        await db.query(
            `UPDATE users SET 
                subscription_plan = 'privileged',
                subscription_status = 'active',
                subscription_expires_at = NULL
             WHERE email = $1`,
            [email]
        );

        const user = userResult.rows[0];
        console.log(`🔑 管理員授權：${email} 已升級為特權帳號`);

        res.json({
            message: `已授予特權：${email}`,
            user: {
                id: user.id,
                email: user.email,
                plan: 'privileged',
                status: 'active'
            }
        });
    } catch (err) {
        console.error('授予特權錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/revoke-privilege
 * 撤銷特權，降回試用帳號
 */
router.post('/revoke-privilege', adminAuth, async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ error: '請提供 email' });
        }

        const userResult = await db.query(
            'SELECT id, email, subscription_plan FROM users WHERE email = $1',
            [email]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: `找不到帳號：${email}` });
        }

        if (userResult.rows[0].subscription_plan !== 'privileged') {
            return res.status(400).json({ error: `${email} 不是特權帳號` });
        }

        await db.query(
            `UPDATE users SET 
                subscription_plan = 'trial',
                subscription_status = 'trial',
                subscription_expires_at = NULL
             WHERE email = $1`,
            [email]
        );

        console.log(`🔒 管理員撤權：${email} 已降回試用帳號`);

        res.json({
            message: `已撤銷特權：${email}`,
            user: {
                id: userResult.rows[0].id,
                email: email,
                plan: 'trial',
                status: 'trial'
            }
        });
    } catch (err) {
        console.error('撤銷特權錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/list-privileged
 * 列出所有特權帳號
 */
router.post('/list-privileged', adminAuth, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT id, email, store_name, created_at 
             FROM users 
             WHERE subscription_plan = 'privileged' 
             ORDER BY created_at DESC`
        );

        res.json({
            count: result.rows.length,
            users: result.rows
        });
    } catch (err) {
        console.error('列出特權帳號錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// ==========================================
//  用戶管理 (Admin Dashboard)
// ==========================================

/**
 * POST /api/admin/users
 * 列出所有使用者，包含統計數據 (素材數、專案數、付款數)
 */
router.post('/users', adminAuth, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT u.id, u.email, u.store_name, u.subscription_plan, u.subscription_status, u.is_banned, u.created_at,
                    (SELECT COUNT(*) FROM materials WHERE user_id = u.id) as materials_count,
                    (SELECT COUNT(*) FROM projects WHERE user_id = u.id) as projects_count,
                    (SELECT COUNT(*) FROM payments WHERE user_id = u.id) as payments_count
             FROM users u
             ORDER BY u.created_at DESC`
        );

        res.json({
            count: result.rows.length,
            users: result.rows
        });
    } catch (err) {
        console.error('獲取用戶列表錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/ban
 * 切換帳號的停權狀態
 */
router.post('/ban', adminAuth, async (req, res) => {
    try {
        const { id, is_banned } = req.body;

        if (!id) {
            return res.status(400).json({ error: '請提供用戶 ID' });
        }

        const result = await db.query(
            'UPDATE users SET is_banned = $1 WHERE id = $2 RETURNING email, is_banned',
            [!!is_banned, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '找不到該用戶' });
        }

        console.log(`🔨 管理員操作：${result.rows[0].email} 停權狀態變更為 ${!!is_banned}`);
        res.json({ message: '停權狀態已更新', user: result.rows[0] });
    } catch (err) {
        console.error('停權操作錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/update-plan
 * 變更用戶方案狀態
 */
router.post('/update-plan', adminAuth, async (req, res) => {
    try {
        const { id, plan } = req.body;
        const validPlans = ['trial', 'basic', 'pro', 'privileged'];

        if (!id || !plan || !validPlans.includes(plan)) {
            return res.status(400).json({ error: '無效的請求或方案名稱' });
        }

        const statusMap = {
            'trial': 'trial',
            'basic': 'active',
            'pro': 'active',
            'privileged': 'active'
        };

        const result = await db.query(
            `UPDATE users SET 
                subscription_plan = $1,
                subscription_status = $2
             WHERE id = $3 RETURNING email, subscription_plan`,
            [plan, statusMap[plan], id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '找不到該用戶' });
        }

        console.log(`💳 管理員操作：${result.rows[0].email} 方案變更為 ${plan}`);
        res.json({ message: '方案已更新', user: result.rows[0] });
    } catch (err) {
        console.error('方案變更錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/delete-user
 * 徹底刪除會員帳號檔案庫與資料
 */
router.post('/delete-user', adminAuth, async (req, res) => {
    try {
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({ error: '請提供用戶 ID' });
        }

        const userResult = await db.query('SELECT email FROM users WHERE id = $1', [id]);
        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: '找不到該用戶' });
        }
        const userEmail = userResult.rows[0].email;

        // 1. 刪除實體檔案 (uploads/userId)
        const userUploadDir = path.join(__dirname, '..', 'uploads', id);
        if (fs.existsSync(userUploadDir)) {
            fs.rmSync(userUploadDir, { recursive: true, force: true });
        }

        // 2. 刪除資料庫 (因 ON DELETE CASCADE 會一併清除 materials, projects 等記錄)
        await db.query('DELETE FROM users WHERE id = $1', [id]);

        console.log(`🗑️ 管理員操作：徹底刪除會員 ${userEmail} (${id})`);
        res.json({ message: `會員 ${userEmail} 與其所有資料已徹底刪除` });
    } catch (err) {
        console.error('刪除用戶錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// ==========================================
//  全域素材管理 (Admin Dashboard)
// ==========================================

/**
 * POST /api/admin/materials
 * 取得全域所有使用者的素材
 */
router.post('/materials', adminAuth, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT m.*, u.email as user_email
             FROM materials m
             LEFT JOIN users u ON m.user_id = u.id
             ORDER BY m.created_at DESC`
        );

        res.json({
            count: result.rows.length,
            materials: result.rows
        });
    } catch (err) {
        console.error('獲取素材列表錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/delete-material
 * 管理員刪除指定素材及其檔案
 */
router.post('/delete-material', adminAuth, async (req, res) => {
    try {
        const { id } = req.body;

        if (!id) {
            return res.status(400).json({ error: '請提供素材 ID' });
        }

        const result = await db.query('SELECT * FROM materials WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: '找不到該素材' });
        }

        const material = result.rows[0];

        // 刪除實體檔案
        const filePath = path.join(__dirname, '..', material.file_path);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // 刪除紀錄
        await db.query('DELETE FROM materials WHERE id = $1', [id]);

        console.log(`🗑️ 管理員操作：刪除素材 ${material.name} (${material.id})`);
        res.json({ message: '素材已徹底移除' });
    } catch (err) {
        console.error('刪除素材錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// ==========================================
//  字型管理
// ==========================================

/**
 * POST /api/admin/upload-font
 * 上傳字型檔（管理員審核後操作）
 * Form fields: file, name, family, userId(optional), secret
 */
router.post('/upload-font', fontUpload.single('file'), adminAuth, async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: '請選擇字型檔案' });
        }

        const { name, family, userId } = req.body;

        if (!name || !family) {
            return res.status(400).json({ error: '請提供字型名稱 (name) 與 CSS family 名稱 (family)' });
        }

        // 檢查 family 是否重複
        const existing = await db.query('SELECT id FROM fonts WHERE family = $1', [family]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: `字型 family "${family}" 已存在` });
        }

        // 如果指定 userId，確認用戶存在
        if (userId) {
            const userCheck = await db.query('SELECT id FROM users WHERE id = $1', [userId]);
            if (userCheck.rows.length === 0) {
                return res.status(404).json({ error: `找不到用戶：${userId}` });
            }
        }

        // 取得副檔名 → 格式
        const ext = path.extname(req.file.originalname).toLowerCase();
        const format = ext.replace('.', ''); // woff2, woff, ttf, otf

        // 儲存檔案
        const filename = `${uuidv4()}${ext}`;
        const fullPath = path.join(fontsDir, filename);
        fs.writeFileSync(fullPath, req.file.buffer);

        const filePath = `/uploads/fonts/${filename}`;

        // 寫入 DB
        const result = await db.query(
            `INSERT INTO fonts (name, family, file_path, format, user_id, uploaded_by)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [name, family, filePath, format, userId || null, 'admin']
        );

        console.log(`🔤 字型上傳：${name} (${family})${userId ? ` → 用戶 ${userId}` : ' → 全域'}`);

        res.status(201).json({
            message: `字型 "${name}" 上傳成功`,
            font: result.rows[0]
        });
    } catch (err) {
        console.error('上傳字型錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/delete-font
 * 刪除字型（DB + 檔案）
 */
router.post('/delete-font', adminAuth, async (req, res) => {
    try {
        const { fontId } = req.body;

        if (!fontId) {
            return res.status(400).json({ error: '請提供 fontId' });
        }

        const result = await db.query('SELECT * FROM fonts WHERE id = $1', [fontId]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: '字型不存在' });
        }

        const font = result.rows[0];

        // 刪除檔案
        const fullPath = path.join(__dirname, '..', font.file_path);
        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
        }

        // 刪除 DB 記錄
        await db.query('DELETE FROM fonts WHERE id = $1', [fontId]);

        console.log(`🗑️ 字型刪除：${font.name} (${font.family})`);

        res.json({ message: `字型 "${font.name}" 已刪除` });
    } catch (err) {
        console.error('刪除字型錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/admin/list-fonts
 * 列出所有已上傳字型
 */
router.post('/list-fonts', adminAuth, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT f.*, u.email as user_email 
             FROM fonts f 
             LEFT JOIN users u ON f.user_id = u.id 
             ORDER BY f.created_at DESC`
        );

        res.json({
            count: result.rows.length,
            fonts: result.rows
        });
    } catch (err) {
        console.error('列出字型錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

module.exports = router;
