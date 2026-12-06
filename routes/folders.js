const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// 套用認證
router.use(authMiddleware);

// 列出資料夾
router.get('/', async (req, res) => {
    try {
        const result = await db.query(
            `SELECT f.*, 
                    (SELECT COUNT(*) FROM projects WHERE folder_id = f.id) as project_count
             FROM folders f 
             WHERE f.user_id = $1 
             ORDER BY f.created_at DESC`,
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('列出資料夾錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 建立資料夾
router.post('/', async (req, res) => {
    try {
        const { name, color = '#6366f1' } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ error: '請提供資料夾名稱' });
        }

        const result = await db.query(
            `INSERT INTO folders (user_id, name, color) 
             VALUES ($1, $2, $3) 
             RETURNING *`,
            [req.user.id, name.trim(), color]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('建立資料夾錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 重新命名資料夾
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, color } = req.body;

        const updates = [];
        const values = [];
        let paramIndex = 1;

        if (name !== undefined) {
            updates.push(`name = $${paramIndex++}`);
            values.push(name.trim());
        }
        if (color !== undefined) {
            updates.push(`color = $${paramIndex++}`);
            values.push(color);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: '請提供要更新的欄位' });
        }

        values.push(id);
        values.push(req.user.id);

        const result = await db.query(
            `UPDATE folders 
             SET ${updates.join(', ')} 
             WHERE id = $${paramIndex++} AND user_id = $${paramIndex}
             RETURNING *`,
            values
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '資料夾不存在' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('更新資料夾錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 刪除資料夾
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            'DELETE FROM folders WHERE id = $1 AND user_id = $2 RETURNING id',
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '資料夾不存在' });
        }

        res.json({ message: '資料夾已刪除' });
    } catch (err) {
        console.error('刪除資料夾錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

module.exports = router;
