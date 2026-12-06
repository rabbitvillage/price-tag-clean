const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// Stripe 初始化（延遲載入，允許沒有 key 時不崩潰）
let stripe = null;
function getStripe() {
    if (!stripe && process.env.STRIPE_SECRET_KEY) {
        stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    }
    return stripe;
}

// 方案定義
const PLANS = {
    monthly: {
        name: '月訂閱',
        amount: 3000, // NT$30 (以分為單位)
        currency: 'twd',
        interval: 'month'
    },
    yearly: {
        name: '年訂閱',
        amount: 30000, // NT$300 (以分為單位)
        currency: 'twd',
        interval: 'year'
    }
};

/**
 * POST /api/subscription/checkout
 * 建立 Stripe Checkout Session，回傳結帳 URL
 */
router.post('/checkout', authMiddleware, async (req, res) => {
    try {
        const stripeClient = getStripe();
        if (!stripeClient) {
            return res.status(503).json({ error: '付款服務尚未設定' });
        }

        const { plan } = req.body; // 'monthly' or 'yearly'
        if (!plan || !PLANS[plan]) {
            return res.status(400).json({ error: '無效的訂閱方案，請選擇 monthly 或 yearly' });
        }

        const priceId = plan === 'monthly'
            ? process.env.STRIPE_MONTHLY_PRICE_ID
            : process.env.STRIPE_YEARLY_PRICE_ID;

        if (!priceId) {
            return res.status(503).json({ error: '付款方案尚未設定' });
        }

        // 取得或建立 Stripe Customer
        const userResult = await db.query(
            'SELECT id, email, stripe_customer_id FROM users WHERE id = $1',
            [req.user.id]
        );
        const user = userResult.rows[0];

        let customerId = user.stripe_customer_id;
        if (!customerId) {
            const customer = await stripeClient.customers.create({
                email: user.email,
                metadata: { user_id: user.id }
            });
            customerId = customer.id;
            await db.query(
                'UPDATE users SET stripe_customer_id = $1 WHERE id = $2',
                [customerId, user.id]
            );
        }

        const appUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;

        // 建立 Checkout Session
        const session = await stripeClient.checkout.sessions.create({
            customer: customerId,
            payment_method_types: ['card'],
            mode: 'subscription',
            line_items: [{
                price: priceId,
                quantity: 1
            }],
            success_url: `${appUrl}/pricing?status=success&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${appUrl}/pricing?status=cancelled`,
            metadata: {
                user_id: user.id,
                plan: plan
            },
            subscription_data: {
                metadata: {
                    user_id: user.id,
                    plan: plan
                }
            }
        });

        // 記錄付款
        await db.query(
            `INSERT INTO payments (user_id, stripe_session_id, amount, currency, plan, status)
             VALUES ($1, $2, $3, $4, $5, 'pending')`,
            [user.id, session.id, PLANS[plan].amount, PLANS[plan].currency, plan]
        );

        res.json({ url: session.url, sessionId: session.id });
    } catch (err) {
        console.error('建立結帳錯誤:', err);
        res.status(500).json({ error: '建立結帳頁面失敗' });
    }
});

/**
 * POST /api/subscription/webhook
 * 接收 Stripe Webhook 事件
 * 注意：此路由不使用 authMiddleware，使用 Stripe 簽名驗證
 */
router.post('/webhook', async (req, res) => {
    const stripeClient = getStripe();
    if (!stripeClient) {
        return res.status(503).send('Stripe not configured');
    }

    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
        if (webhookSecret) {
            event = stripeClient.webhooks.constructEvent(req.body, sig, webhookSecret);
        } else {
            // 開發模式：不驗證簽名
            event = JSON.parse(req.body.toString());
        }
    } catch (err) {
        console.error('Webhook 簽名驗證失敗:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
        switch (event.type) {
            case 'checkout.session.completed': {
                const session = event.data.object;
                const userId = session.metadata.user_id;
                const plan = session.metadata.plan;

                if (userId && plan) {
                    // 計算到期時間
                    const expiresAt = new Date();
                    if (plan === 'monthly') {
                        expiresAt.setMonth(expiresAt.getMonth() + 1);
                    } else {
                        expiresAt.setFullYear(expiresAt.getFullYear() + 1);
                    }

                    // 更新使用者訂閱狀態
                    await db.query(
                        `UPDATE users SET 
                            subscription_plan = $1,
                            subscription_status = 'active',
                            subscription_expires_at = $2
                         WHERE id = $3`,
                        [plan, expiresAt.toISOString(), userId]
                    );

                    // 更新付款記錄
                    await db.query(
                        `UPDATE payments SET 
                            status = 'completed',
                            stripe_subscription_id = $1
                         WHERE stripe_session_id = $2`,
                        [session.subscription, session.id]
                    );

                    console.log(`✅ 用戶 ${userId} 訂閱成功：${plan}`);
                }
                break;
            }

            case 'invoice.payment_succeeded': {
                // 定期扣款成功（續訂）
                const invoice = event.data.object;
                const subscriptionId = invoice.subscription;

                if (subscriptionId) {
                    const subscription = await stripeClient.subscriptions.retrieve(subscriptionId);
                    const userId = subscription.metadata.user_id;
                    const plan = subscription.metadata.plan;

                    if (userId) {
                        const expiresAt = new Date();
                        if (plan === 'monthly') {
                            expiresAt.setMonth(expiresAt.getMonth() + 1);
                        } else {
                            expiresAt.setFullYear(expiresAt.getFullYear() + 1);
                        }

                        await db.query(
                            `UPDATE users SET 
                                subscription_status = 'active',
                                subscription_expires_at = $1
                             WHERE id = $2`,
                            [expiresAt.toISOString(), userId]
                        );

                        console.log(`✅ 用戶 ${userId} 續訂成功`);
                    }
                }
                break;
            }

            case 'customer.subscription.deleted': {
                // 訂閱取消
                const subscription = event.data.object;
                const userId = subscription.metadata.user_id;

                if (userId) {
                    await db.query(
                        `UPDATE users SET 
                            subscription_status = 'cancelled',
                            subscription_plan = 'trial'
                         WHERE id = $1`,
                        [userId]
                    );
                    console.log(`⚠️ 用戶 ${userId} 訂閱已取消`);
                }
                break;
            }

            case 'invoice.payment_failed': {
                // 扣款失敗
                const invoice = event.data.object;
                const subscriptionId = invoice.subscription;

                if (subscriptionId) {
                    const subscription = await stripeClient.subscriptions.retrieve(subscriptionId);
                    const userId = subscription.metadata.user_id;

                    if (userId) {
                        console.log(`❌ 用戶 ${userId} 扣款失敗`);
                        // Stripe 會自動重試，這裡只記錄
                    }
                }
                break;
            }
        }

        res.json({ received: true });
    } catch (err) {
        console.error('Webhook 處理錯誤:', err);
        res.status(500).json({ error: 'Webhook 處理失敗' });
    }
});

/**
 * GET /api/subscription/status
 * 查詢當前使用者訂閱狀態
 */
router.get('/status', authMiddleware, async (req, res) => {
    try {
        const result = await db.query(
            `SELECT subscription_plan, subscription_status, subscription_expires_at 
             FROM users WHERE id = $1`,
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: '用戶不存在' });
        }

        const user = result.rows[0];
        const isPrivileged = user.subscription_plan === 'privileged';
        const isActive = isPrivileged ||
            (user.subscription_status === 'active' &&
                user.subscription_expires_at &&
                new Date(user.subscription_expires_at) > new Date());

        // 取得當前用量
        const [projectCount, materialCount] = await Promise.all([
            db.query('SELECT COUNT(*) as count FROM projects WHERE user_id = $1', [req.user.id]),
            db.query('SELECT COUNT(*) as count FROM materials WHERE user_id = $1', [req.user.id])
        ]);

        res.json({
            plan: user.subscription_plan || 'trial',
            status: isActive ? 'active' : (user.subscription_status || 'trial'),
            expiresAt: user.subscription_expires_at,
            usage: {
                projects: parseInt(projectCount.rows[0].count),
                materials: parseInt(materialCount.rows[0].count),
                limit: isActive ? null : 5 // null = 無限制
            }
        });
    } catch (err) {
        console.error('查詢訂閱狀態錯誤:', err);
        res.status(500).json({ error: '伺服器錯誤' });
    }
});

/**
 * POST /api/subscription/cancel
 * 取消訂閱
 */
router.post('/cancel', authMiddleware, async (req, res) => {
    try {
        const stripeClient = getStripe();
        if (!stripeClient) {
            return res.status(503).json({ error: '付款服務尚未設定' });
        }

        const userResult = await db.query(
            'SELECT stripe_customer_id FROM users WHERE id = $1',
            [req.user.id]
        );

        if (!userResult.rows[0]?.stripe_customer_id) {
            return res.status(400).json({ error: '您沒有有效的訂閱' });
        }

        // 取得該用戶的活躍訂閱
        const subscriptions = await stripeClient.subscriptions.list({
            customer: userResult.rows[0].stripe_customer_id,
            status: 'active'
        });

        if (subscriptions.data.length === 0) {
            return res.status(400).json({ error: '找不到活躍的訂閱' });
        }

        // 取消訂閱（到期後才停止）
        await stripeClient.subscriptions.update(subscriptions.data[0].id, {
            cancel_at_period_end: true
        });

        res.json({ message: '訂閱將在到期後取消', cancelAt: subscriptions.data[0].current_period_end });
    } catch (err) {
        console.error('取消訂閱錯誤:', err);
        res.status(500).json({ error: '取消訂閱失敗' });
    }
});

/**
 * POST /api/subscription/portal
 * 建立 Stripe Customer Portal Session（管理帳單）
 */
router.post('/portal', authMiddleware, async (req, res) => {
    try {
        const stripeClient = getStripe();
        if (!stripeClient) {
            return res.status(503).json({ error: '付款服務尚未設定' });
        }

        const userResult = await db.query(
            'SELECT stripe_customer_id FROM users WHERE id = $1',
            [req.user.id]
        );

        if (!userResult.rows[0]?.stripe_customer_id) {
            return res.status(400).json({ error: '您沒有付款記錄' });
        }

        const appUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;

        const portalSession = await stripeClient.billingPortal.sessions.create({
            customer: userResult.rows[0].stripe_customer_id,
            return_url: `${appUrl}/pricing`
        });

        res.json({ url: portalSession.url });
    } catch (err) {
        console.error('建立帳單管理錯誤:', err);
        res.status(500).json({ error: '建立帳單管理頁面失敗' });
    }
});

module.exports = router;
