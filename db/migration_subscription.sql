-- ============================================
-- 訂閱金流系統 - 資料庫遷移腳本
-- 適用：已有 users / projects / materials 表的生產環境
-- 執行：docker exec -i price-tag-db psql -U pricetag -d price_tag_editor < db/migration_subscription.sql
-- ============================================

-- 1. users 表新增訂閱相關欄位
ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_plan VARCHAR(20) DEFAULT 'trial';
ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(20) DEFAULT 'trial';
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS registration_ip VARCHAR(45);

-- 2. 建立 IP 登入記錄表
CREATE TABLE IF NOT EXISTS ip_login_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address VARCHAR(45) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action VARCHAR(20) NOT NULL DEFAULT 'login',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ip_login_logs_ip ON ip_login_logs(ip_address);
CREATE INDEX IF NOT EXISTS idx_ip_login_logs_user ON ip_login_logs(user_id);

-- 3. 建立付款記錄表
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stripe_payment_id VARCHAR(255),
    stripe_subscription_id VARCHAR(255),
    amount INTEGER NOT NULL,
    currency VARCHAR(10) DEFAULT 'twd',
    status VARCHAR(20) NOT NULL DEFAULT 'succeeded',
    plan VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_stripe ON payments(stripe_payment_id);

-- 完成
DO $$ BEGIN RAISE NOTICE '✅ 訂閱系統遷移完成'; END $$;
