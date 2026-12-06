/**
 * 額度檢查中介層
 * 試用帳號限制：最多 5 個專案、5 張素材
 */
const db = require('../db');

const TRIAL_LIMIT = 5;

/**
 * 取得使用者訂閱狀態
 */
async function getUserSubscription(userId) {
    const result = await db.query(
        'SELECT subscription_plan, subscription_status, subscription_expires_at FROM users WHERE id = $1',
        [userId]
    );
    if (result.rows.length === 0) return null;
    const user = result.rows[0];

    // 如果是付費訂閱但已過期，視為 trial
    if (user.subscription_status === 'active' && user.subscription_expires_at && user.subscription_plan !== 'privileged') {
        if (new Date(user.subscription_expires_at) < new Date()) {
            // 過期 → 降級為 trial
            await db.query(
                "UPDATE users SET subscription_status = 'expired', subscription_plan = 'trial' WHERE id = $1",
                [userId]
            );
            return { plan: 'trial', status: 'expired' };
        }
    }

    return {
        plan: user.subscription_plan || 'trial',
        status: user.subscription_status || 'trial'
    };
}

/**
 * 檢查是否為付費用戶
 */
function isPaidUser(subscription) {
    return subscription &&
        subscription.status === 'active' &&
        (subscription.plan === 'monthly' || subscription.plan === 'yearly' || subscription.plan === 'privileged');
}

/**
 * 專案額度檢查中介層
 */
function checkProjectQuota(req, res, next) {
    (async () => {
        try {
            const subscription = await getUserSubscription(req.user.id);

            if (isPaidUser(subscription)) {
                return next();
            }

            // 試用帳號：檢查專案數量
            const countResult = await db.query(
                'SELECT COUNT(*) as count FROM projects WHERE user_id = $1',
                [req.user.id]
            );
            const count = parseInt(countResult.rows[0].count);

            if (count >= TRIAL_LIMIT) {
                return res.status(403).json({
                    error: `試用帳號最多保留 ${TRIAL_LIMIT} 張圖片，請升級訂閱以解鎖無限制功能`,
                    code: 'QUOTA_EXCEEDED',
                    limit: TRIAL_LIMIT,
                    current: count
                });
            }

            next();
        } catch (err) {
            console.error('額度檢查錯誤:', err);
            res.status(500).json({ error: '伺服器錯誤' });
        }
    })();
}

/**
 * 素材額度檢查中介層
 */
function checkMaterialQuota(req, res, next) {
    (async () => {
        try {
            const subscription = await getUserSubscription(req.user.id);

            if (isPaidUser(subscription)) {
                return next();
            }

            // 試用帳號：檢查素材數量
            const countResult = await db.query(
                'SELECT COUNT(*) as count FROM materials WHERE user_id = $1',
                [req.user.id]
            );
            const count = parseInt(countResult.rows[0].count);

            if (count >= TRIAL_LIMIT) {
                return res.status(403).json({
                    error: `試用帳號最多上傳 ${TRIAL_LIMIT} 張素材，請升級訂閱以解鎖無限制功能`,
                    code: 'QUOTA_EXCEEDED',
                    limit: TRIAL_LIMIT,
                    current: count
                });
            }

            next();
        } catch (err) {
            console.error('額度檢查錯誤:', err);
            res.status(500).json({ error: '伺服器錯誤' });
        }
    })();
}

/**
 * 匯出額度檢查（API 端點用）
 */
function checkExportQuota(req, res, next) {
    (async () => {
        try {
            const subscription = await getUserSubscription(req.user.id);

            if (isPaidUser(subscription)) {
                return next();
            }

            // 試用帳號：限制匯出數量
            const requestedCount = req.body.projectIds ? req.body.projectIds.length : 1;

            if (requestedCount > TRIAL_LIMIT) {
                return res.status(403).json({
                    error: `試用帳號最多匯出 ${TRIAL_LIMIT} 張圖片，請升級訂閱以解鎖無限制功能`,
                    code: 'EXPORT_QUOTA_EXCEEDED',
                    limit: TRIAL_LIMIT,
                    requested: requestedCount
                });
            }

            next();
        } catch (err) {
            console.error('匯出額度檢查錯誤:', err);
            res.status(500).json({ error: '伺服器錯誤' });
        }
    })();
}

module.exports = {
    checkProjectQuota,
    checkMaterialQuota,
    checkExportQuota,
    getUserSubscription,
    isPaidUser,
    TRIAL_LIMIT
};
