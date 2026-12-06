-- 價格牌編輯器資料庫 Schema
-- PostgreSQL

-- 啟用 UUID 擴充
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 用戶表
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    store_name VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 素材類型 ENUM
DO $$ BEGIN
    CREATE TYPE material_type AS ENUM ('background', 'logo', 'decoration');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 素材表
CREATE TABLE IF NOT EXISTS materials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type material_type NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    name VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 資料夾表（必須在 projects 之前建立）
CREATE TABLE IF NOT EXISTS folders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    color VARCHAR(20) DEFAULT '#6366f1',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 專案表
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL DEFAULT '未命名專案',
    canvas_json JSONB,
    thumbnail TEXT,
    folder_id UUID REFERENCES folders(id) ON DELETE SET NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_materials_user ON materials(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_updated ON projects(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_folder ON projects(folder_id);
CREATE INDEX IF NOT EXISTS idx_folders_user ON folders(user_id);

-- ===== 訂閱與金流相關 =====

-- 擴充 users 表：訂閱欄位
DO $$ BEGIN
    ALTER TABLE users ADD COLUMN subscription_plan VARCHAR(20) DEFAULT 'trial';
EXCEPTION WHEN duplicate_column THEN null;
END $$;
DO $$ BEGIN
    ALTER TABLE users ADD COLUMN subscription_status VARCHAR(20) DEFAULT 'trial';
EXCEPTION WHEN duplicate_column THEN null;
END $$;
DO $$ BEGIN
    ALTER TABLE users ADD COLUMN stripe_customer_id VARCHAR(100);
EXCEPTION WHEN duplicate_column THEN null;
END $$;
DO $$ BEGIN
    ALTER TABLE users ADD COLUMN subscription_expires_at TIMESTAMP;
EXCEPTION WHEN duplicate_column THEN null;
END $$;
DO $$ BEGIN
    ALTER TABLE users ADD COLUMN registration_ip VARCHAR(45);
EXCEPTION WHEN duplicate_column THEN null;
END $$;

-- IP 登入記錄表（防洗試用）
CREATE TABLE IF NOT EXISTS ip_login_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ip_address VARCHAR(45) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ip_login_ip ON ip_login_logs(ip_address);
CREATE INDEX IF NOT EXISTS idx_ip_login_user ON ip_login_logs(user_id);

-- 付款記錄表
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stripe_session_id VARCHAR(200),
    stripe_subscription_id VARCHAR(200),
    amount INTEGER NOT NULL,
    currency VARCHAR(10) DEFAULT 'twd',
    status VARCHAR(20) DEFAULT 'pending',
    plan VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_session ON payments(stripe_session_id);

-- ===== 自定義字型系統 =====

-- 字型表
CREATE TABLE IF NOT EXISTS fonts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    family VARCHAR(100) NOT NULL UNIQUE,
    file_path VARCHAR(500) NOT NULL,
    format VARCHAR(20) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    uploaded_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fonts_user ON fonts(user_id);
CREATE INDEX IF NOT EXISTS idx_fonts_family ON fonts(family);
