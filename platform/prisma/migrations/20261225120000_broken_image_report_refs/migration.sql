-- 失效图片报告通用化：用 refs 记录跨模块（提示词/工具/导航）的引用位置，替代仅面向 prompt 的 promptIds
-- 表为新建且尚无数据，直接丢弃旧列即可
ALTER TABLE "BrokenImageReport" DROP COLUMN IF EXISTS "promptIds";
ALTER TABLE "BrokenImageReport" ADD COLUMN "refs" JSONB NOT NULL DEFAULT '[]';
