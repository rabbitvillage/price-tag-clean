-- 忘記密碼系統遷移腳本 (db/migration_forgot_password.sql)

-- 1. 新增 reset_password_token 欄位 (加上 IF NOT EXISTS 避免重複執行報錯)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name='users' AND column_name='reset_password_token') THEN
        ALTER TABLE users ADD COLUMN reset_password_token VARCHAR(100);
    END IF;
END $$;

-- 2. 新增 reset_password_expires_at 欄位
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name='users' AND column_name='reset_password_expires_at') THEN
        ALTER TABLE users ADD COLUMN reset_password_expires_at TIMESTAMP;
    END IF;
END $$;

-- 3. 建立索引加速 Token 查詢
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relname = 'idx_users_reset_token' AND n.nspname = 'public'
    ) THEN
        CREATE INDEX idx_users_reset_token ON users(reset_password_token);
    END IF;
END $$;

-- 通知成功
DO $$ 
BEGIN 
    RAISE NOTICE '✅ 忘記密碼系統資料庫遷移完成！'; 
END $$;
