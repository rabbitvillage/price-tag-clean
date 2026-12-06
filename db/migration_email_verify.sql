-- Email Verification Migration Script
-- Adds email verification status and token for user registration

-- 1. 新增 email_verify_token 欄位
DO $$ BEGIN
    ALTER TABLE users ADD COLUMN email_verify_token VARCHAR(100);
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- 2. 新增 is_email_verified 欄位 (預設為 false，新註冊的預設狀態)
DO $$ BEGIN
    ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN DEFAULT FALSE;
EXCEPTION
    WHEN duplicate_column THEN null;
END $$;

-- 3. 將目前已存在的所有「舊使用者」手動判定為「已驗證」
-- 保障已經在系統內的測試帳號與管理員不會被登出卡在驗證畫面
UPDATE users SET is_email_verified = TRUE WHERE is_email_verified = FALSE;
