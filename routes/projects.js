const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');
const { checkProjectQuota } = require('../middleware/quotaCheck');

// 套用認證到所有路由
router.use(authMiddleware);

// 列出專案
router.get('/', async (req, res) => {
    try {
        const result = await db.query(
            `SELECT id, name, thumbnail, folder_id, updated_at, created_at 
             FROM projects 
             WHERE user_id = $1 
             ORDER BY updated_at DESC`,
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('列出專案錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 取得專案詳情
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await db.query(
            'SELECT * FROM projects WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '專案不存在' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('取得專案錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 新建專案（試用帳號限 5 個）
router.post('/', checkProjectQuota, async (req, res) => {
    try {
        const { name = '未命名專案', canvasJson = null } = req.body;

        const result = await db.query(
            `INSERT INTO projects (user_id, name, canvas_json)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [req.user.id, name, canvasJson ? JSON.stringify(canvasJson) : null]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('新建專案錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 儲存專案
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, canvasJson, thumbnail } = req.body;

        // 檢查專案是否存在
        const existing = await db.query(
            'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );

        if (existing.rows.length === 0) {
            return res.status(404).json({ error: '專案不存在' });
        }

        // 動態建立更新語句
        const updates = [];
        const values = [];
        let paramIndex = 1;

        if (name !== undefined) {
            updates.push(`name = $${paramIndex++}`);
            values.push(name);
        }
        if (canvasJson !== undefined) {
            updates.push(`canvas_json = $${paramIndex++}`);
            values.push(JSON.stringify(canvasJson));
        }
        if (thumbnail !== undefined) {
            updates.push(`thumbnail = $${paramIndex++}`);
            values.push(thumbnail);
        }

        updates.push(`updated_at = CURRENT_TIMESTAMP`);

        values.push(id);
        values.push(req.user.id);

        const result = await db.query(
            `UPDATE projects 
             SET ${updates.join(', ')} 
             WHERE id = $${paramIndex++} AND user_id = $${paramIndex}
             RETURNING *`,
            values
        );

        res.json(result.rows[0]);
    } catch (err) {
        console.error('儲存專案錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 移動專案到資料夾
router.patch('/:id/folder', async (req, res) => {
    try {
        const { id } = req.params;
        const { folderId } = req.body; // null 表示移至未分類

        // 如果有指定資料夾，檢查資料夾是否存在且屬於該使用者
        if (folderId) {
            const folder = await db.query(
                'SELECT id FROM folders WHERE id = $1 AND user_id = $2',
                [folderId, req.user.id]
            );
            if (folder.rows.length === 0) {
                return res.status(404).json({ error: '資料夾不存在' });
            }
        }

        const result = await db.query(
            `UPDATE projects 
             SET folder_id = $1, updated_at = CURRENT_TIMESTAMP 
             WHERE id = $2 AND user_id = $3 
             RETURNING *`,
            [folderId, id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '專案不存在' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('移動專案錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 刪除專案
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            'DELETE FROM projects WHERE id = $1 AND user_id = $2 RETURNING id',
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '專案不存在' });
        }

        res.json({ message: '專案已刪除' });
    } catch (err) {
        console.error('刪除專案錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

module.exports = router;
