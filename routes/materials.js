const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const authMiddleware = require('../middleware/auth');
const { checkMaterialQuota } = require('../middleware/quotaCheck');

// 基礎上傳目錄
const baseUploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(baseUploadDir)) {
    fs.mkdirSync(baseUploadDir, { recursive: true });
}

/**
 * 取得或建立用戶專屬上傳目錄
 */
function getUserUploadDir(userId) {
    const userDir = path.join(baseUploadDir, userId);
    if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
    }
    return userDir;
}

// 設定 Multer - 使用記憶體暫存，稍後手動存檔到用戶目錄
const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB 限制
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('只允許上傳圖片檔案 (JPEG, PNG, GIF, WebP)'));
        }
    }
});

/**
 * 驗證圖片 magic bytes（從檔案）
 * 防止惡意文件偽裝成圖片上傳
 */
function validateImageMagicBytes(filePath) {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(12);
    fs.readSync(fd, buffer, 0, 12, 0);
    fs.closeSync(fd);
    return checkMagicBytes(buffer);
}

/**
 * 驗證圖片 magic bytes（從記憶體 buffer）
 */
function validateImageMagicBytesFromBuffer(buffer) {
    if (!buffer || buffer.length < 12) return false;
    return checkMagicBytes(buffer);
}

/**
 * 檢查 magic bytes
 */
function checkMagicBytes(buffer) {
    // JPEG: FF D8 FF
    if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
        return true;
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
        return true;
    }
    // GIF: 47 49 46 38
    if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
        return true;
    }
    // WebP: RIFF....WEBP
    if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
        buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) {
        return true;
    }
    return false;
}

// 套用認證到所有路由
router.use(authMiddleware);

// 列出素材
router.get('/', async (req, res) => {
    try {
        const { type } = req.query;

        let query = 'SELECT * FROM materials WHERE user_id = $1';
        const params = [req.user.id];

        if (type) {
            query += ' AND type = $2';
            params.push(type);
        }

        query += ' ORDER BY created_at DESC';

        const result = await db.query(query, params);
        res.json(result.rows);
    } catch (err) {
        console.error('列出素材錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 上傳素材（試用帳號限 5 張）
router.post('/', checkMaterialQuota, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: '請選擇檔案' });
        }

        // 從記憶體 buffer 驗證 magic bytes
        if (!validateImageMagicBytesFromBuffer(req.file.buffer)) {
            return res.status(400).json({ error: '文件格式驗證失敗，請上傳有效的圖片文件' });
        }

        const { type = 'decoration', name } = req.body;
        const validTypes = ['background', 'logo', 'decoration'];

        if (!validTypes.includes(type)) {
            return res.status(400).json({ error: '無效的素材類型' });
        }

        // 取得用戶專屬上傳目錄
        const userUploadDir = getUserUploadDir(req.user.id);

        // 產生檔名並寫入檔案
        const ext = path.extname(req.file.originalname);
        const filename = `${uuidv4()}${ext}`;
        const fullPath = path.join(userUploadDir, filename);

        fs.writeFileSync(fullPath, req.file.buffer);

        // 資料庫儲存路徑（包含用戶 ID）
        const filePath = `/uploads/${req.user.id}/${filename}`;
        const materialName = name || req.file.originalname;

        const result = await db.query(
            `INSERT INTO materials (user_id, type, file_path, name)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [req.user.id, type, filePath, materialName]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('上傳素材錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

// 刪除素材
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // 查詢素材
        const result = await db.query(
            'SELECT * FROM materials WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '素材不存在' });
        }

        const material = result.rows[0];

        // 刪除檔案
        const filePath = path.join(__dirname, '..', material.file_path);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // 刪除資料庫記錄
        await db.query('DELETE FROM materials WHERE id = $1', [id]);

        res.json({ message: '素材已刪除' });
    } catch (err) {
        console.error('刪除素材錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

module.exports = router;
