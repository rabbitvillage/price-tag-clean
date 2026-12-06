const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// 所有字型路由需登入
router.use(authMiddleware);

/**
 * GET /api/fonts
 * 取得當前用戶可用的字型清單
 * 回傳：全域字型（user_id IS NULL）+ 該用戶專屬字型
 */
router.get('/', async (req, res) => {
    try {
        const result = await db.query(
            `SELECT id, name, family, file_path, format 
             FROM fonts 
             WHERE user_id IS NULL OR user_id = $1
             ORDER BY created_at ASC`,
            [req.user.id]
        );

        res.json({
            fonts: result.rows.map(f => ({
                id: f.id,
                name: f.name,
                family: f.family,
                url: f.file_path,
                format: f.format
            }))
        });
    } catch (err) {
        console.error('取得字型錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

module.exports = router;
