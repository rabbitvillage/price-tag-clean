-- ============================================
-- 自定義字型系統 - 資料庫遷移腳本
-- 執行：docker exec -i price-tag-db psql -U pricetag -d price_tag_editor < db/migration_fonts.sql
-- ============================================

-- 字型表
CREATE TABLE IF NOT EXISTS fonts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    family VARCHAR(100) NOT NULL UNIQUE,
    file_path VARCHAR(500) NOT NULL,
    format VARCHAR(20) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    uploaded_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fonts_user ON fonts(user_id);
CREATE INDEX IF NOT EXISTS idx_fonts_family ON fonts(family);

-- 完成
DO $$ BEGIN RAISE NOTICE '✅ 字型系統遷移完成'; END $$;
