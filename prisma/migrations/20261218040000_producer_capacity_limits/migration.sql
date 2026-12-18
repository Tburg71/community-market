-- Producer capacity limits (Phase 1 §5.12.1)
ALTER TABLE "system_config" ADD COLUMN "producer_free_max_active_products" INTEGER NOT NULL DEFAULT 10;
ALTER TABLE "system_config" ADD COLUMN "producer_paid_max_active_products" INTEGER NOT NULL DEFAULT 50;
ALTER TABLE "system_config" ADD COLUMN "producer_free_max_batches_per_product" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "system_config" ADD COLUMN "producer_paid_max_batches_per_product" INTEGER NOT NULL DEFAULT 10;

ALTER TYPE "AdminActionKind" ADD VALUE 'producer_cap_lifo_pause';