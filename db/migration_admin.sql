-- ============================================
-- 後台管理系統 - 資料庫遷移腳本
-- 適用：已有 users 表的生產環境
-- 執行：docker exec -i price-tag-db psql -U pricetag -d price_tag_editor < db/migration_admin.sql
-- ============================================

-- users 表新增停權狀態欄位
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT false;

-- 完成
DO $$ BEGIN RAISE NOTICE '✅ 後台管理系統 (停權欄位) 遷移完成'; END $$;
